import { supabase } from '../lib/supabase';

export interface PublicTeam {
  team_id: string;
  name: string;
  tag: string | null;
  description: string;
  logo_path: string | null;
  game_id: string;
  game_name: string;
  university_id: string | null;
  university_name: string | null;
}

export interface PublicTeamDetail extends PublicTeam {
  active_member_count: number;
}

export interface PublicTournament {
  tournament_id: string;
  name: string;
  description: string;
  banner_path: string | null;
  scope: string;
  university_id: string | null;
  university_name: string | null;
  game_id: string;
  game_name: string;
  starts_at: string | null;
  ends_at: string | null;
  status: string;
  participation_mode: string;
  max_entries: number | null;
  approved_entry_count: number;
}

export interface PublicTournamentDetail extends PublicTournament {
  registration_deadline: string | null;
  rules: unknown;
  prize: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function requiredText(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error(`Herkese açık kayıt yanıtında ${key} alanı eksik.`);
  return value;
}

function nullableText(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error(`Herkese açık kayıt yanıtında ${key} alanı geçersiz.`);
  return value;
}

function count(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function rows(data: unknown, label: string): Record<string, unknown>[] {
  if (!Array.isArray(data)) throw new Error(`${label} yanıtı beklenen biçimde değil.`);
  return data.map((item) => {
    const row = asRecord(item);
    if (!row) throw new Error(`${label} yanıtında geçersiz kayıt var.`);
    return row;
  });
}

function mapTeam(row: Record<string, unknown>): PublicTeam {
  return {
    team_id: requiredText(row, 'team_id'),
    name: requiredText(row, 'name'),
    tag: nullableText(row, 'tag'),
    description: requiredText(row, 'description'),
    logo_path: nullableText(row, 'logo_path'),
    game_id: requiredText(row, 'game_id'),
    game_name: requiredText(row, 'game_name'),
    university_id: nullableText(row, 'university_id'),
    university_name: nullableText(row, 'university_name'),
  };
}

function mapTournament(row: Record<string, unknown>): PublicTournament {
  return {
    tournament_id: requiredText(row, 'tournament_id'),
    name: requiredText(row, 'name'),
    description: requiredText(row, 'description'),
    banner_path: nullableText(row, 'banner_path'),
    scope: requiredText(row, 'scope'),
    university_id: nullableText(row, 'university_id'),
    university_name: nullableText(row, 'university_name'),
    game_id: requiredText(row, 'game_id'),
    game_name: requiredText(row, 'game_name'),
    starts_at: nullableText(row, 'starts_at'),
    ends_at: nullableText(row, 'ends_at'),
    status: requiredText(row, 'status'),
    participation_mode: requiredText(row, 'participation_mode'),
    max_entries: row.max_entries === null || row.max_entries === undefined ? null : count(row, 'max_entries'),
    approved_entry_count: count(row, 'approved_entry_count'),
  };
}

export async function listPublicTeams(): Promise<PublicTeam[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('list_public_teams');
  if (error) throw error;
  return rows(data, 'Herkese açık takımlar').map(mapTeam);
}

export async function getPublicTeam(teamId: string): Promise<PublicTeamDetail | null | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.rpc('get_public_team', { p_team_id: teamId });
  if (error) throw error;
  const result = rows(data, 'Takım detayı');
  if (!result.length) return null;
  return { ...mapTeam(result[0]), active_member_count: count(result[0], 'active_member_count') };
}

export async function listPublicTournaments(): Promise<PublicTournament[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('list_public_tournaments');
  if (error) throw error;
  return rows(data, 'Herkese açık turnuvalar').map(mapTournament);
}

export async function getPublicTournament(tournamentId: string): Promise<PublicTournamentDetail | null | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.rpc('get_public_tournament', { p_tournament_id: tournamentId });
  if (error) throw error;
  const result = rows(data, 'Turnuva detayı');
  if (!result.length) return null;
  return {
    ...mapTournament(result[0]),
    registration_deadline: nullableText(result[0], 'registration_deadline'),
    rules: result[0].rules ?? null,
    prize: result[0].prize ?? null,
  };
}
