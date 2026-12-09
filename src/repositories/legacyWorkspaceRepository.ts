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
  const { data, error } = await getSupabaseClient()
    .from('club_workspaces')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

export async function createLegacyWorkspace(
  userId: string,
  clubName: string,
  database: EsportsDatabase
): Promise<LegacyWorkspace> {
  const { data, error } = await getSupabaseClient()
    .from('club_workspaces')
    .upsert(
      { user_id: userId, club_name: clubName, data: database },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function saveLegacyWorkspace(
  userId: string,
  database: EsportsDatabase
): Promise<void> {
  const { error } = await getSupabaseClient().from('club_workspaces').upsert(
    {
      user_id: userId,
      club_name: database.settings.clubName,
      data: database,
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}
