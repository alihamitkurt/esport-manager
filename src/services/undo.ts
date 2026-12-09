import {
  AppSettings,
  EsportsDatabase,
  Game,
  Player,
  Tournament,
  TournamentMatch,
  TournamentParticipant,
  TournamentTeam,
  TeamRoleType,
} from '../types/esports';
import { DEFAULT_SETTINGS } from './storage';

export interface UndoMembership {
  teamId: string;
  role: TeamRoleType;
  index: number;
  wasCaptain: boolean;
}

export interface UndoResult {
  db: EsportsDatabase;
  restored: boolean;
}

export interface UndoAction {
  id: string;
  message: string;
  restore: (db: EsportsDatabase) => UndoResult;
}

function insertAt<T>(items: T[], item: T, index: number): T[] {
  const next = [...items];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

export function createPlayerUndoAction(
  player: Player,
  index: number
): UndoAction {
  return {
    id: `player:${player.id}`,
    message: `"${player.nickname}" silindi.`,
    restore: (db) => {
      if (db.players.some((item) => item.id === player.id)) {
        return { db, restored: false };
      }
      return {
        db: { ...db, players: insertAt(db.players, player, index) },
        restored: true,
      };
    },
  };
}

export function createGameUndoAction(game: Game, index: number): UndoAction {
  return {
    id: `game:${game.id}`,
    message: `"${game.name}" silindi.`,
    restore: (db) => {
      if (db.games.some((item) => item.id === game.id)) {
        return { db, restored: false };
      }
      return {
        db: { ...db, games: insertAt(db.games, game, index) },
        restored: true,
      };
    },
  };
}

export function createTournamentUndoAction(
  tournament: Tournament,
  index: number
): UndoAction {
  return {
    id: `tournament:${tournament.id}`,
    message: `"${tournament.name}" turnuvası silindi.`,
    restore: (db) => {
      if (db.tournaments.some((item) => item.id === tournament.id)) {
        return { db, restored: false };
      }
      return {
        db: { ...db, tournaments: insertAt(db.tournaments, tournament, index) },
        restored: true,
      };
    },
  };
}

export function createTeamUndoAction(
  tournamentId: string,
  team: TournamentTeam,
  index: number
): UndoAction {
  return {
    id: `team:${team.id}`,
    message: `"${team.name}" takımı silindi.`,
    restore: (db) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      if (!tournament || tournament.teams.some((item) => item.id === team.id)) {
        return { db, restored: false };
      }
      return {
        db: {
          ...db,
          tournaments: db.tournaments.map((item) =>
            item.id === tournamentId
              ? { ...item, teams: insertAt(item.teams, team, index) }
              : item
          ),
        },
        restored: true,
      };
    },
  };
}

export function createParticipantUndoAction(
  tournamentId: string,
  participant: TournamentParticipant,
  participantIndex: number,
  memberships: UndoMembership[]
): UndoAction {
  return {
    id: `participant:${tournamentId}:${participant.playerId}`,
    message: `"${participant.playerSnapshot.nickname}" katılımcısı turnuvadan çıkarıldı.`,
    restore: (db) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      if (!tournament) return { db, restored: false };
      const hasParticipant = tournament.participants.some(
        (item) => item.playerId === participant.playerId
      );

      let restored = false;
      const participants = hasParticipant
        ? tournament.participants
        : insertAt(tournament.participants, participant, participantIndex);
      if (!hasParticipant) restored = true;

      let alreadyAssigned = tournament.teams.some(
        (team) =>
          team.starters.includes(participant.playerId) ||
          team.substitutes.includes(participant.playerId)
      );
      const teams = tournament.teams.map((team) => {
        const membership = memberships.find((item) => item.teamId === team.id);
        if (!membership || alreadyAssigned) return team;
        const list = membership.role === 'starter' ? team.starters : team.substitutes;
        if (list.includes(participant.playerId)) {
          alreadyAssigned = true;
          return team;
        }
        const nextList = insertAt(list, participant.playerId, membership.index);
        const nextTeam =
          membership.role === 'starter'
            ? { ...team, starters: nextList }
            : { ...team, substitutes: nextList };
        if (
          membership.wasCaptain &&
          membership.role === 'starter' &&
          (!team.captainPlayerId || team.captainPlayerId === participant.playerId)
        ) {
          nextTeam.captainPlayerId = participant.playerId;
        }
        restored = true;
        alreadyAssigned = true;
        return nextTeam;
      });

      if (!restored) return { db, restored: false };
      return {
        db: {
          ...db,
          tournaments: db.tournaments.map((item) =>
            item.id === tournamentId
              ? { ...item, participants, teams }
              : item
          ),
        },
        restored: true,
      };
    },
  };
}

export function createMatchUndoAction(
  tournamentId: string,
  match: TournamentMatch,
  index: number
): UndoAction {
  return {
    id: `match:${match.id}`,
    message: 'Maç kaydı silindi.',
    restore: (db) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      if (!tournament || tournament.matches.some((item) => item.id === match.id)) {
        return { db, restored: false };
      }
      return {
        db: {
          ...db,
          tournaments: db.tournaments.map((item) =>
            item.id === tournamentId
              ? { ...item, matches: insertAt(item.matches, match, index) }
              : item
          ),
        },
        restored: true,
      };
    },
  };
}

export function createRosterRemovalUndoAction(
  tournamentId: string,
  teamId: string,
  playerId: string,
  nickname: string,
  role: TeamRoleType,
  index: number,
  wasCaptain: boolean
): UndoAction {
  return {
    id: `roster:${tournamentId}:${teamId}:${playerId}`,
    message: `"${nickname}" oyuncusu takımdan çıkarıldı.`,
    restore: (db) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      if (!tournament) return { db, restored: false };
      const team = tournament.teams.find((item) => item.id === teamId);
      const participantExists = tournament.participants.some(
        (item) => item.playerId === playerId
      );
      if (!team || !participantExists) return { db, restored: false };
      if (
        tournament.teams.some(
          (item) => item.starters.includes(playerId) || item.substitutes.includes(playerId)
        )
      ) {
        return { db, restored: false };
      }

      const list = role === 'starter' ? team.starters : team.substitutes;
      const updatedList = insertAt(list, playerId, index);
      const updatedTeam =
        role === 'starter'
          ? { ...team, starters: updatedList }
          : { ...team, substitutes: updatedList };
      if (
        wasCaptain &&
        role === 'starter' &&
        (!team.captainPlayerId || team.captainPlayerId === playerId)
      ) {
        updatedTeam.captainPlayerId = playerId;
      }
      return {
        db: {
          ...db,
          tournaments: db.tournaments.map((item) =>
            item.id === tournamentId
              ? {
                  ...item,
                  teams: item.teams.map((current) =>
                    current.id === teamId ? updatedTeam : current
                  ),
                }
              : item
          ),
        },
        restored: true,
      };
    },
  };
}

export function createDatabaseResetUndoAction(snapshot: EsportsDatabase): UndoAction {
  return {
    id: `database:${snapshot.updatedAt}`,
    message: 'Tüm veriler sıfırlandı.',
    restore: (db) => {
      const games = [
        ...db.games,
        ...snapshot.games.filter((saved) => !db.games.some((item) => item.id === saved.id)),
      ];
      const players = [
        ...db.players,
        ...snapshot.players.filter((saved) => !db.players.some((item) => item.id === saved.id)),
      ];
      const tournaments = [
        ...db.tournaments,
        ...snapshot.tournaments.filter(
          (saved) => !db.tournaments.some((item) => item.id === saved.id)
        ),
      ];
      const settings = isDefaultSettings(db.settings) ? snapshot.settings : db.settings;
      const restored =
        games.length !== db.games.length ||
        players.length !== db.players.length ||
        tournaments.length !== db.tournaments.length ||
        settings !== db.settings;
      return {
        db: restored ? { ...db, settings, games, players, tournaments } : db,
        restored,
      };
    },
  };
}

function isDefaultSettings(settings: AppSettings): boolean {
  return (
    settings.clubName === DEFAULT_SETTINGS.clubName &&
    settings.applicationName === DEFAULT_SETTINGS.applicationName &&
    settings.themeId === DEFAULT_SETTINGS.themeId &&
    settings.profileImageDataUrl === DEFAULT_SETTINGS.profileImageDataUrl &&
    settings.defaultWinPoints === DEFAULT_SETTINGS.defaultWinPoints &&
    settings.defaultDrawPoints === DEFAULT_SETTINGS.defaultDrawPoints &&
    settings.defaultLossPoints === DEFAULT_SETTINGS.defaultLossPoints
  );
}
