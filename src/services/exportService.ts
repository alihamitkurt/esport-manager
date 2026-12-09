import { EsportsDatabase, Tournament, TournamentParticipant, TournamentTeam } from '../types/esports';
import { formatDisplayDate } from '../utils/date';
import { createBackupPayload } from './storage';

function findParticipant(
  tournament: Tournament,
  playerId: string
): TournamentParticipant | undefined {
  return tournament.participants.find((p) => p.playerId === playerId);
}

function getName(tournament: Tournament, playerId: string): string {
  const part = findParticipant(tournament, playerId);
  return part ? part.playerSnapshot.nickname : 'Bilinmeyen Oyuncu';
}

export function formatSingleTeamDiscord(
  tournament: Tournament,
  team: TournamentTeam,
  includeTournamentHeader = true
): string {
  const lines: string[] = [];

  if (includeTournamentHeader) {
    lines.push(tournament.name.toLocaleUpperCase('tr-TR'));
    lines.push(formatDisplayDate(tournament.date));
    lines.push('');
  }

  lines.push(`TAKIM: ${team.name}`);
  if (team.captainPlayerId) {
    lines.push(`Kaptan: ${getName(tournament, team.captainPlayerId)}`);
  } else {
    lines.push('Kaptan: Belirlenmedi');
  }

  lines.push('');
  lines.push('As Oyuncular:');
  if (team.starters.length === 0) {
    lines.push('-');
  } else {
    team.starters.forEach((pid) => {
      lines.push(getName(tournament, pid));
    });
  }

  lines.push('');
  lines.push('Yedekler:');
  if (team.substitutes.length === 0) {
    lines.push('-');
  } else {
    team.substitutes.forEach((pid) => {
      lines.push(getName(tournament, pid));
    });
  }

  return lines.join('\n');
}

export function formatAllTeamsDiscord(tournament: Tournament): string {
  const lines: string[] = [
    tournament.name.toLocaleUpperCase('tr-TR'),
    `${formatDisplayDate(tournament.date)}${tournament.startTime ? ` • ${tournament.startTime}` : ''}`,
    `Oyun: ${tournament.gameSnapshot.name}`,
    '',
  ];

  if (tournament.teams.length === 0) {
    lines.push('Henüz takım oluşturulmamış.');
    return lines.join('\n');
  }

  tournament.teams.forEach((team, idx) => {
    if (idx > 0) lines.push('\n----------------------------------------\n');
    lines.push(formatSingleTeamDiscord(tournament, team, false));
  });

  return lines.join('\n');
}

export function formatTournamentFullText(tournament: Tournament): string {
  const lines: string[] = [];
  lines.push(`${formatDisplayDate(tournament.date)} ${tournament.name.toLocaleUpperCase('tr-TR')}`);
  lines.push(`Oyun: ${tournament.gameSnapshot.name}`);
  if (tournament.startTime) lines.push(`Başlangıç: ${tournament.startTime}`);
  if (tournament.description) lines.push(`Açıklama: ${tournament.description}`);

  lines.push('');
  lines.push('=== GENEL NOTLAR ===');
  lines.push(tournament.generalNotes.trim() || '(Genel not yok)');

  lines.push('');
  lines.push('=== TAKIMLAR ===');
  if (tournament.teams.length === 0) {
    lines.push('(Takım yok)');
  } else {
    tournament.teams.forEach((team) => {
      lines.push('');
      lines.push(formatSingleTeamDiscord(tournament, team, false));
      if (team.notes.trim()) {
        lines.push('');
        lines.push('Takım Notları:');
        lines.push(team.notes.trim());
      }
      lines.push('--------------------');
    });
  }

  if (tournament.matches.length > 0) {
    lines.push('');
    lines.push('=== FİKSTÜR VE SONUÇLAR ===');
    tournament.matches.forEach((m, idx) => {
      const score =
        m.scoreA !== null && m.scoreA !== undefined && m.scoreB !== null && m.scoreB !== undefined
          ? `${m.scoreA} - ${m.scoreB}`
          : 'vs';
      const round = m.roundLabel ? `[${m.roundLabel}] ` : '';
      const dateTime = [formatDisplayDate(m.matchDate), m.matchTime].filter((v) => v && v !== '-').join(' ');
      lines.push(
        `${idx + 1}. ${round}${m.teamASnapshotName} ${score} ${m.teamBSnapshotName}${dateTime ? ` (${dateTime})` : ''}`
      );
    });
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string): string {
  const str = value ?? '';
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTournamentTeamsCsv(tournament: Tournament): string {
  const headers = [
    'Turnuva',
    'Tarih',
    'Oyun',
    'Takım',
    'Kadro Tipi',
    'Kaptan',
    'Oyuncu Adı',
    'Oyun İçi Adı',
    'Rank',
    'Puan',
    'Ana Rol',
    'İkincil Rol',
    'Discord',
  ];

  const rows: string[][] = [headers];

  const pushPlayerRow = (teamName: string, roleType: string, isCaptain: boolean, playerId: string) => {
    const part = findParticipant(tournament, playerId);
    const snap = part?.playerSnapshot;
    const gp = snap?.gameProfile;
    rows.push([
      tournament.name,
      formatDisplayDate(tournament.date),
      tournament.gameSnapshot.name,
      teamName,
      roleType,
      isCaptain ? 'Evet' : 'Hayır',
      snap?.nickname || 'Bilinmeyen Oyuncu',
      gp?.inGameName || '',
      gp?.rank || '',
      gp?.customScore || '',
      gp?.primaryRole || '',
      gp?.secondaryRole || '',
      snap?.discord || '',
    ]);
  };

  for (const team of tournament.teams) {
    for (const pid of team.starters) {
      pushPlayerRow(team.name, 'As Oyuncu', team.captainPlayerId === pid, pid);
    }
    for (const pid of team.substitutes) {
      pushPlayerRow(team.name, 'Yedek', false, pid);
    }
  }

  // Also include unassigned participants
  const assignedIds = new Set(
    tournament.teams.flatMap((t) => [...t.starters, ...t.substitutes])
  );
  for (const p of tournament.participants) {
    if (!assignedIds.has(p.playerId)) {
      pushPlayerRow('Takımsız', 'Katılımcı', false, p.playerId);
    }
  }

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function exportTournamentBackupJson(db: EsportsDatabase): string {
  return JSON.stringify(createBackupPayload(db), null, 2);
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
