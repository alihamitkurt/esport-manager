import { supabase } from '../lib/supabase';

export interface PublicProfileGame {
  game: string;
  in_game_name: string;
  rank: string;
  division?: string | null;
  lp_rr_elo?: string | null;
  primary_role?: string | null;
  secondary_role?: string | null;
}

export interface PublicProfileSocialLink {
  platform: string;
  url: string;
}

export interface PublicPlayerAchievement {
  id: string;
  title: string;
  description: string;
}

export interface PublicPlayerRanking {
  profile_id: string;
  username: string;
  nickname: string;
  avatar_path: string | null;
  matches_played: number;
  wins: number;
  losses: number;
  tournaments_played: number;
  win_rate: number;
}

export interface PublicPlayerCareer {
  matches_played: number;
  wins: number;
  losses: number;
  tournaments_played: number;
  win_rate: number;
  achievements: PublicPlayerAchievement[];
}

export interface PublicProfile {
  profile_id: string;
  username: string;
  nickname: string;
  avatar_path: string | null;
  bio: string;
  full_name: string | null;
  university_name: string | null;
  game_accounts: PublicProfileGame[];
  social_links: PublicProfileSocialLink[];
}

export interface PublicProfileListItem {
  profile_id: string;
  username: string;
  nickname: string;
  avatar_path: string | null;
  bio: string;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function safeUrl(value: unknown): string | null {
  const candidate = text(value, 2048);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseGame(value: unknown): PublicProfileGame | null {
  const row = record(value);
  if (!row) return null;
  const game = text(row.game, 60);
  const inGameName = text(row.in_game_name, 60);
  if (!game || !inGameName) return null;
  return {
    game,
    in_game_name: inGameName,
    rank: text(row.rank, 40),
    division: text(row.division, 40) || null,
    lp_rr_elo: text(row.lp_rr_elo, 40) || null,
    primary_role: text(row.primary_role, 40) || null,
    secondary_role: text(row.secondary_role, 40) || null,
  };
}

function parseSocialLink(value: unknown): PublicProfileSocialLink | null {
  const row = record(value);
  if (!row) return null;
  const platform = text(row.platform, 30);
  const url = safeUrl(row.url);
  return platform && url ? { platform, url } : null;
}

function parseListItem(value: unknown): PublicProfileListItem | null {
  const row = record(value);
  if (!row) return null;
  const profileId = text(row.profile_id, 160);
  const username = text(row.username, 30);
  if (!profileId || !username) return null;
  return {
    profile_id: profileId,
    username,
    nickname: text(row.nickname, 80) || username,
    avatar_path: safeUrl(row.avatar_path),
    bio: text(row.bio),
  };
}

export async function listPublicPlayerProfiles(): Promise<PublicProfileListItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_public_profiles', {
    p_limit: 100,
    p_offset: 0,
  });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  return data.map(parseListItem).filter((item): item is PublicProfileListItem => item !== null);
}

export async function getPublicPlayerProfile(username: string): Promise<PublicProfile | null> {
  if (!supabase) return null;
  const normalizedUsername = username.trim().replace(/^@/, '');
  if (!normalizedUsername || normalizedUsername.length > 30) return null;
  const { data, error } = await supabase.rpc('get_public_profile', {
    p_username: normalizedUsername,
  });
  if (error) throw error;
  if (!Array.isArray(data) || data.length === 0) return null;
  const row = record(data[0]);
  if (!row) return null;

  const profileId = text(row.profile_id, 160);
  const resolvedUsername = text(row.username, 30);
  if (!profileId || !resolvedUsername) return null;

  const games = Array.isArray(row.game_accounts)
    ? row.game_accounts.map(parseGame).filter((item): item is PublicProfileGame => item !== null)
    : [];
  const socials = Array.isArray(row.social_links)
    ? row.social_links.map(parseSocialLink).filter((item): item is PublicProfileSocialLink => item !== null)
    : [];

  return {
    profile_id: profileId,
    username: resolvedUsername,
    nickname: text(row.nickname, 80) || resolvedUsername,
    avatar_path: safeUrl(row.avatar_path),
    bio: text(row.bio),
    full_name: text(row.full_name, 100) || null,
    university_name: text(row.university_name, 120) || null,
    game_accounts: games,
    social_links: socials,
  };
}

export async function getPublicPlayerCareer(username: string): Promise<PublicPlayerCareer | null> {
  if (!supabase) return null;
  const normalizedUsername = username.trim().replace(/^@/, '');
  if (!normalizedUsername || normalizedUsername.length > 30) return null;
  const { data, error } = await supabase.rpc('get_public_player_career', {
    p_username: normalizedUsername,
  });
  if (error) throw error;
  if (!Array.isArray(data) || data.length === 0) return null;
  const row = record(data[0]);
  if (!row) return null;
  const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : Number(value) || 0;
  const achievements = Array.isArray(row.achievements)
    ? row.achievements.flatMap((item) => {
      const achievement = record(item);
      if (!achievement) return [];
      const id = text(achievement.id, 60);
      const title = text(achievement.title, 80);
      if (!id || !title) return [];
      return [{ id, title, description: text(achievement.description, 200) }];
    })
    : [];
  return {
    matches_played: number(row.matches_played),
    wins: number(row.wins),
    losses: number(row.losses),
    tournaments_played: number(row.tournaments_played),
    win_rate: number(row.win_rate),
    achievements,
  };
}

export async function listPublicPlayerRankings(): Promise<PublicPlayerRanking[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_public_player_rankings', { p_limit: 100 });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : Number(value) || 0;
  return data.flatMap((value) => {
    const row = record(value);
    if (!row) return [];
    const profileId = text(row.profile_id, 160);
    const username = text(row.username, 30);
    if (!profileId || !username) return [];
    return [{
      profile_id: profileId,
      username,
      nickname: text(row.nickname, 80) || username,
      avatar_path: text(row.avatar_path, 2048) || null,
      matches_played: number(row.matches_played),
      wins: number(row.wins),
      losses: number(row.losses),
      tournaments_played: number(row.tournaments_played),
      win_rate: number(row.win_rate),
    }];
  });
}
