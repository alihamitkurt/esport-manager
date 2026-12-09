import { supabase } from '../lib/supabase';

export interface PublicEvent {
  event_id: string;
  title: string;
  description: string;
  image_path: string | null;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  capacity: number | null;
  registration_url: string | null;
  university_id: string | null;
  university_name: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function requiredText(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error(`Etkinlik yanıtında ${key} alanı eksik.`);
  return value;
}

function nullableText(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value == null) return null;
  if (typeof value !== 'string') throw new Error(`Etkinlik yanıtında ${key} alanı geçersiz.`);
  return value;
}

function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function mapEvent(value: unknown): PublicEvent {
  const row = asRecord(value);
  if (!row) throw new Error('Etkinlik yanıtında geçersiz kayıt var.');
  const capacityValue = row.capacity;
  const capacity = capacityValue == null ? null : Number(capacityValue);
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) {
    throw new Error('Etkinlik kapasitesi geçersiz.');
  }
  const startsAt = requiredText(row, 'starts_at');
  if (Number.isNaN(new Date(startsAt).getTime())) throw new Error('Etkinlik tarihi geçersiz.');
  return {
    event_id: requiredText(row, 'event_id'),
    title: requiredText(row, 'title'),
    description: requiredText(row, 'description'),
    image_path: nullableText(row, 'image_path'),
    starts_at: startsAt,
    ends_at: nullableText(row, 'ends_at'),
    location: nullableText(row, 'location'),
    capacity,
    registration_url: safeHttpUrl(nullableText(row, 'registration_url')),
    university_id: nullableText(row, 'university_id'),
    university_name: nullableText(row, 'university_name'),
  };
}

export async function listPublicEvents(): Promise<PublicEvent[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_public_events');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Etkinlik listesi beklenen biçimde değil.');
  return data.map(mapEvent);
}
