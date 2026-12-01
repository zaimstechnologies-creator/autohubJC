import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseServerConfigured, supabaseServer } from '@/lib/supabaseServerClient';
import { normalizeJobCard } from '@/lib/dataStore';
import {
  getSupabaseJobCardsErrorMessage,
  isDeletedAtColumnMissing,
} from '@/lib/supabaseErrorMessage';

export const dynamic = 'force-dynamic';

const DELETED_RETENTION_MS = 3 * 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidPlateNumber(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z0-9 -]{1,12}$/i.test(value.trim());
}

function databaseUnavailable() {
  return NextResponse.json(
    { error: 'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.' },
    { status: 503 }
  );
}

function databaseFailure(error: { message: string }) {
  const message = getSupabaseJobCardsErrorMessage(error);
  console.error('Job-card database request failed:', message);
  return NextResponse.json(
    { error: message },
    { status: 503 }
  );
}

function idFilter(identifier: string) {
  return UUID_PATTERN.test(identifier)
    ? { column: 'id', value: identifier }
    : { column: 'job_card_number', value: identifier };
}

export async function GET(req: NextRequest) {
  if (!isSupabaseServerConfigured || !supabaseServer) return databaseUnavailable();

  const identifier = new URL(req.url).searchParams.get('id');
  if (identifier) {
    const filter = idFilter(identifier);
    const { data, error } = await supabaseServer
      .from('job_cards')
      .select('*')
      .eq(filter.column, filter.value)
      .maybeSingle();

    if (error) return databaseFailure(error);
    if (!data || data.deleted_at) {
      return NextResponse.json({ error: 'Job card not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: normalizeJobCard(data) });
  }

  const { data, error } = await supabaseServer
    .from('job_cards')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return databaseFailure(error);
  const retentionCutoff = Date.now() - DELETED_RETENTION_MS;
  const retainedCards = data.filter((card) => {
    if (!card.deleted_at) return true;
    const deletedAt = new Date(card.deleted_at).getTime();
    return !Number.isFinite(deletedAt) || deletedAt > retentionCutoff;
  });
  return NextResponse.json({ success: true, data: retainedCards.map(normalizeJobCard) });
}

export async function POST(req: NextRequest) {
  if (!isSupabaseServerConfigured || !supabaseServer) return databaseUnavailable();

  try {
    const body = await req.json();
    if (!body.job_card_number || !body.customer_name || !body.plate_number) {
      return NextResponse.json(
        { error: 'Job card number, customer name, and plate number are required.' },
        { status: 400 }
      );
    }
    if (!isValidPlateNumber(body.plate_number)) {
      return NextResponse.json(
        { error: 'Plate number must contain only letters, numbers, spaces, or dashes (maximum 12 characters).' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const normalized = normalizeJobCard({
      ...body,
      job_card_number: body.job_card_number,
      created_at: body.created_at || now,
      updated_at: now,
    });
    const { id: _clientId, ...insertPayload } = normalized;
    delete insertPayload.deleted_at;
    if (typeof body.id === 'string' && UUID_PATTERN.test(body.id)) {
      Object.assign(insertPayload, { id: body.id });
    }

    const { data, error } = await supabaseServer
      .from('job_cards')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) return databaseFailure(error);
    return NextResponse.json(
      { success: true, data: normalizeJobCard(data) },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid request body.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  if (!isSupabaseServerConfigured || !supabaseServer) return databaseUnavailable();

  try {
    const body = await req.json();
    const identifier = String(body.id || body.job_card_number || '');
    if (!identifier) {
      return NextResponse.json({ error: 'Missing job card identifier.' }, { status: 400 });
    }
    if (body.plate_number !== undefined && !isValidPlateNumber(body.plate_number)) {
      return NextResponse.json(
        { error: 'Plate number must contain only letters, numbers, spaces, or dashes (maximum 12 characters).' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const normalized = normalizeJobCard({
      ...body,
      updated_at: now,
      ...(body.status === 'CLOSED_PAID' && !body.closed_at ? { closed_at: now } : {}),
    });
    const { id: _clientId, ...updatePayload } = normalized;
    delete updatePayload.deleted_at;
    const filter = idFilter(identifier);

    let updateResult = await supabaseServer
      .from('job_cards')
      .update(updatePayload)
      .eq(filter.column, filter.value)
      .is('deleted_at', null)
      .select('*')
      .maybeSingle();

    if (isDeletedAtColumnMissing(updateResult.error)) {
      updateResult = await supabaseServer
        .from('job_cards')
        .update(updatePayload)
        .eq(filter.column, filter.value)
        .select('*')
        .maybeSingle();
    }

    if (updateResult.error) return databaseFailure(updateResult.error);
    if (!updateResult.data) {
      return NextResponse.json({ error: 'Job card not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: normalizeJobCard(updateResult.data) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid request body.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isSupabaseServerConfigured || !supabaseServer) return databaseUnavailable();

  try {
    const body = await req.json();
    const identifier = String(body.id || body.job_card_number || '');
    if (!identifier) {
      return NextResponse.json({ error: 'Missing job card identifier.' }, { status: 400 });
    }

    const filter = idFilter(identifier);
    const now = new Date().toISOString();
    let query = supabaseServer
      .from('job_cards')
      .update({ deleted_at: now, updated_at: now })
      .eq(filter.column, filter.value)
      .neq('status', 'CLOSED_PAID')
      .is('deleted_at', null);

    if (typeof body.lastUpdatedAt === 'string' && body.lastUpdatedAt) {
      query = query.eq('updated_at', body.lastUpdatedAt);
    }

    const { data, error } = await query.select('*').maybeSingle();
    if (error) return databaseFailure(error);
    if (!data) {
      const { data: existingCard, error: lookupError } = await supabaseServer
        .from('job_cards')
        .select('id, status, deleted_at, updated_at')
        .eq(filter.column, filter.value)
        .maybeSingle();

      if (lookupError) return databaseFailure(lookupError);
      if (!existingCard) {
        return NextResponse.json({ error: 'Job card not found.' }, { status: 404 });
      }

      const errorMessage = existingCard.deleted_at
        ? 'This job card has already been deleted.'
        : existingCard.status === 'CLOSED_PAID'
        ? 'Only active job cards can be deleted.'
        : 'This job card changed. Reload the latest data and try again.';
      return NextResponse.json({ error: errorMessage }, { status: 409 });
    }

    return NextResponse.json({ success: true, data: normalizeJobCard(data) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid request body.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isSupabaseServerConfigured || !supabaseServer) return databaseUnavailable();

  try {
    const body = await req.json();
    const identifier = String(body.id || body.job_card_number || '');
    if (!identifier) {
      return NextResponse.json({ error: 'Missing job card identifier.' }, { status: 400 });
    }

    const filter = idFilter(identifier);
    const now = new Date().toISOString();
    const retentionCutoff = new Date(Date.now() - DELETED_RETENTION_MS).toISOString();
    let query = supabaseServer
      .from('job_cards')
      .update({ deleted_at: null, updated_at: now })
      .eq(filter.column, filter.value)
      .neq('status', 'CLOSED_PAID')
      .gt('deleted_at', retentionCutoff);

    if (typeof body.deletedAt === 'string' && body.deletedAt) {
      query = query.eq('deleted_at', body.deletedAt);
    }

    const { data, error } = await query.select('*').maybeSingle();
    if (error) return databaseFailure(error);
    if (!data) {
      const { data: existingCard, error: lookupError } = await supabaseServer
        .from('job_cards')
        .select('status, deleted_at')
        .eq(filter.column, filter.value)
        .maybeSingle();

      if (lookupError) return databaseFailure(lookupError);
      if (!existingCard) {
        return NextResponse.json({ error: 'Job card not found.' }, { status: 404 });
      }

      const expired =
        existingCard.deleted_at &&
        new Date(existingCard.deleted_at).getTime() <= Date.now() - DELETED_RETENTION_MS;
      const errorMessage = !existingCard.deleted_at
        ? 'This job card is already active.'
        : expired
        ? 'This job card is past its 3-day retention period and cannot be restored.'
        : existingCard.status === 'CLOSED_PAID'
        ? 'Closed job cards cannot be restored as active.'
        : 'This job card changed. Reload the latest data and try again.';
      return NextResponse.json({ error: errorMessage }, { status: 409 });
    }

    return NextResponse.json({ success: true, data: normalizeJobCard(data) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid request body.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
