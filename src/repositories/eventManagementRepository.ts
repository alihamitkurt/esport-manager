import { supabase } from '../lib/supabase';

export type ManagedEventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type ManagedEventVisibility = 'public' | 'private';

export interface ManagedEvent {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string | null;
  capacity: number | null;
  registration_url: string | null;
  university_id: string | null;
  visibility: ManagedEventVisibility;
  status: ManagedEventStatus;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  universities?: { name: string } | null;
}

export interface ManagedUniversity {
  id: string;
  name: string;
}

export interface ManagedEventInput {
  event_id?: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  capacity: number | null;
  registration_url: string;
  university_id: string;
  visibility: ManagedEventVisibility;
  status: ManagedEventStatus;
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Etkinlik yönetimi için Supabase bağlantısı gerekli.');
  const { data, error } = await supabase.functions.invoke('manage-events', { body });
  if (error) {
    const message = typeof data?.error === 'string' ? data.error : error.message;
    throw new Error(message || 'Etkinlik işlemi tamamlanamadı.');
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

export async function listManagedEvents(): Promise<{
  events: ManagedEvent[];
  universities: ManagedUniversity[];
}> {
  const result = await invoke<{
    events: ManagedEvent[];
    universities: ManagedUniversity[];
  }>({ action: 'list' });
  return {
    events: Array.isArray(result.events) ? result.events : [],
    universities: Array.isArray(result.universities) ? result.universities : [],
  };
}

export async function saveManagedEvent(input: ManagedEventInput): Promise<string> {
  const result = await invoke<{ success: boolean; event_id: string }>({
    action: input.event_id ? 'update' : 'create',
    ...input,
  });
  if (!result.success || !result.event_id) throw new Error('Etkinlik kaydedilemedi.');
  return result.event_id;
}

export async function archiveManagedEvent(eventId: string): Promise<void> {
  const result = await invoke<{ success: boolean }>({ action: 'archive', event_id: eventId });
  if (!result.success) throw new Error('Etkinlik arşivlenemedi.');
}
