import type { EsportsDatabase } from '../types/esports';
import { supabase } from '../lib/supabase';

export interface LegacyWorkspace {
  user_id: string;
  club_name: string | null;
  data: unknown;
  updated_at?: string | null;
}

function getSupabaseClient() {
  if (!supabase) throw new Error('Supabase yapılandırılmamış.');
  return supabase;
}

export async function loadLegacyWorkspace(userId: string): Promise<LegacyWorkspace | null> {
  const { data, error } = await getSupabaseClient().rpc('load_my_club_workspace');
  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  if (row.user_id !== userId) {
    throw new Error('Yüklenen kulüp çalışma alanı oturum sahibiyle eşleşmiyor.');
  }
  return row as LegacyWorkspace;
}

export async function createLegacyWorkspace(
  userId: string,
  clubName: string,
  database: EsportsDatabase
): Promise<LegacyWorkspace> {
  if (!supabase) throw new Error('Supabase yapılandırılmamış.');
  const { error } = await supabase.rpc('save_my_club_workspace', {
    p_club_name: clubName,
    p_data: database,
  });
  if (error) throw error;

  await syncLegacyTournamentProjection(database);

  const created = await loadLegacyWorkspace(userId);
  if (!created) throw new Error('Kulüp çalışma alanı kaydedildi ancak geri okunamadı.');
  return created;
}

export async function saveLegacyWorkspace(
  _userId: string,
  database: EsportsDatabase
): Promise<void> {
  const { error } = await getSupabaseClient().rpc('save_my_club_workspace', {
    p_club_name: database.settings.clubName,
    p_data: database,
  });
  if (error) throw error;

  await syncLegacyTournamentProjection(database);
}

async function syncLegacyTournamentProjection(database: EsportsDatabase): Promise<void> {
  const { data, error } = await getSupabaseClient().rpc('sync_my_legacy_tournaments', {
    p_tournaments: database.tournaments,
  });
  if (error) {
    const detail = typeof error.message === 'string' ? error.message : 'Bilinmeyen hata';
    throw new Error(
      `Çalışma alanı kaydedildi ancak herkese açık turnuva verileri eşitlenemedi: ${detail}`
    );
  }

  const result = data && typeof data === 'object'
    ? data as Record<string, unknown>
    : {};
  const skippedConflicts = Number(result.skipped_conflicts ?? 0);
  if (Number.isFinite(skippedConflicts) && skippedConflicts > 0) {
    throw new Error(
      `${skippedConflicts} turnuva başka bir kayıtla aynı kimliği kullandığı için eşitlenmedi; mevcut kayıt korunuyor.`
    );
  }
}
