import { TournamentParticipant } from '../types/esports';

export interface RandomTeamRoster {
  name: string;
  starters: string[];
  substitutes: string[];
}

export interface RandomTeamOptions {
  teamCount: number;
  startersPerTeam: number;
  substitutesPerTeam: number;
}

function validateDistributionOptions(
  participants: TournamentParticipant[],
  options: RandomTeamOptions
): string[] {
  const { teamCount, startersPerTeam, substitutesPerTeam } = options;
  if (!Number.isInteger(teamCount) || teamCount < 1) {
    throw new Error('Takım sayısı en az 1 olmalıdır.');
  }
  if (teamCount > 100) {
    throw new Error('Bir dağıtımda en fazla 100 takım oluşturulabilir.');
  }
  if (
    !Number.isInteger(startersPerTeam) ||
    startersPerTeam < 0 ||
    !Number.isInteger(substitutesPerTeam) ||
    substitutesPerTeam < 0 ||
    startersPerTeam + substitutesPerTeam < 1
  ) {
    throw new Error('As ve yedek oyuncu sayıları geçersiz.');
  }

  const playerIds = participants.map((participant) => participant.playerId);
  if (new Set(playerIds).size !== playerIds.length) {
    throw new Error('Turnuva katılımcıları arasında mükerrer oyuncu var.');
  }
  if (playerIds.length > teamCount * (startersPerTeam + substitutesPerTeam)) {
    throw new Error('Oyuncu sayısı belirlenen takım ve kadro kapasitesini aşıyor.');
  }
  return playerIds;
}

function createEmptyRosters(teamCount: number): RandomTeamRoster[] {
  return Array.from({ length: teamCount }, (_, index) => ({
    name: `Takım ${index + 1}`,
    starters: [],
    substitutes: [],
  }));
}

function addPlayerToRoster(
  roster: RandomTeamRoster,
  playerId: string,
  options: RandomTeamOptions
): void {
  if (roster.starters.length < options.startersPerTeam) {
    roster.starters.push(playerId);
  } else if (roster.substitutes.length < options.substitutesPerTeam) {
    roster.substitutes.push(playerId);
  } else {
    throw new Error('Takım kapasitesi belirlenen as/yedek sayısını aşıyor.');
  }
}

function validateAssignedPlayers(
  rosters: RandomTeamRoster[],
  playerIds: string[]
): void {
  const allAssigned = rosters.flatMap((team) => [...team.starters, ...team.substitutes]);
  if (
    allAssigned.length !== playerIds.length ||
    new Set(allAssigned).size !== playerIds.length ||
    playerIds.some((playerId) => !allAssigned.includes(playerId))
  ) {
    throw new Error('Takım dağıtımı sırasında oyuncu kaybı veya mükerrer atama oluştu.');
  }
  const sizes = rosters.map((team) => team.starters.length + team.substitutes.length);
  if (sizes.length > 0 && Math.max(...sizes) - Math.min(...sizes) > 1) {
    throw new Error('Takım dağılımındaki oyuncu sayısı farkı 1’den fazla olamaz.');
  }
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function getDraftScore(
  participant: TournamentParticipant,
  defaultScore: number
): number {
  if (!Number.isFinite(defaultScore)) {
    throw new Error('Varsayılan puan geçerli bir sayı olmalıdır.');
  }
  const value = participant.playerSnapshot.gameProfile?.customScore?.trim();
  if (!value) return defaultScore;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : defaultScore;
}

export function createRandomTeamDistribution(
  participants: TournamentParticipant[],
  options: RandomTeamOptions,
  random: () => number = Math.random
): RandomTeamRoster[] {
  const playerIds = validateDistributionOptions(participants, options);
  const shuffledIds = shuffle(playerIds, random);
  const rosters = createEmptyRosters(options.teamCount);
  const teamSizes = Array.from(
    { length: options.teamCount },
    (_, index) =>
      Math.floor(shuffledIds.length / options.teamCount) +
      (index < shuffledIds.length % options.teamCount ? 1 : 0)
  );
  let playerIndex = 0;

  rosters.forEach((roster, teamIndex) => {
    const teamPlayerIds = shuffledIds.slice(playerIndex, playerIndex + teamSizes[teamIndex]);
    playerIndex += teamSizes[teamIndex];
    teamPlayerIds.forEach((playerId) => addPlayerToRoster(roster, playerId, options));
  });

  validateAssignedPlayers(rosters, playerIds);
  return rosters;
}

export function createSnakeDraftDistribution(
  participants: TournamentParticipant[],
  options: RandomTeamOptions,
  defaultScore: number,
  random: () => number = Math.random
): RandomTeamRoster[] {
  const playerIds = validateDistributionOptions(participants, options);
  if (!Number.isFinite(defaultScore)) {
    throw new Error('Varsayılan puan geçerli bir sayı olmalıdır.');
  }
  const participantById = new Map(
    participants.map((participant) => [participant.playerId, participant])
  );
  const scoreGroups = new Map<number, string[]>();
  for (const playerId of playerIds) {
    const participant = participantById.get(playerId);
    if (!participant) continue;
    const score = getDraftScore(participant, defaultScore);
    const group = scoreGroups.get(score) || [];
    group.push(playerId);
    scoreGroups.set(score, group);
  }

  const draftOrder = [...scoreGroups.keys()]
    .sort((left, right) => right - left)
    .flatMap((score) => shuffle(scoreGroups.get(score) || [], random));
  const rosters = createEmptyRosters(options.teamCount);
  const forward = Array.from({ length: options.teamCount }, (_, index) => index);
  const backward = [...forward].reverse();
  const snakeOrder = [...forward, ...backward];

  draftOrder.forEach((playerId, pickIndex) => {
    const teamIndex = snakeOrder[pickIndex % snakeOrder.length];
    addPlayerToRoster(rosters[teamIndex], playerId, options);
  });

  validateAssignedPlayers(rosters, playerIds);
  return rosters;
}

function hasSameDistribution(left: RandomTeamRoster[], right: RandomTeamRoster[]): boolean {
  return (
    left.length === right.length &&
    left.every((team, index) => {
      const sorted = (ids: string[]) => [...ids].sort().join('\u0000');
      return (
        sorted(team.starters) === sorted(right[index].starters) &&
        sorted(team.substitutes) === sorted(right[index].substitutes)
      );
    })
  );
}

export function createNewRandomTeamDistribution(
  participants: TournamentParticipant[],
  options: RandomTeamOptions,
  previous: RandomTeamRoster[],
  random: () => number = Math.random
): RandomTeamRoster[] {
  let next = createRandomTeamDistribution(participants, options, random);
  for (let attempt = 0; attempt < 8 && hasSameDistribution(previous, next); attempt += 1) {
    next = createRandomTeamDistribution(participants, options, random);
  }
  if (!hasSameDistribution(previous, next)) return next;

  const firstPopulatedTeam = next.findIndex(
    (team) => team.starters.length + team.substitutes.length > 0
  );
  if (firstPopulatedTeam < 0) return next;

  const emptyTeamIndex = next.findIndex(
    (team, index) =>
      index !== firstPopulatedTeam &&
      team.starters.length + team.substitutes.length === 0
  );
  if (emptyTeamIndex >= 0) {
    const sourceTeam = next[firstPopulatedTeam];
    const sourceList = sourceTeam.starters.length > 0 ? sourceTeam.starters : sourceTeam.substitutes;
    const targetTeam = next[emptyTeamIndex];
    const targetList = sourceList === sourceTeam.starters ? targetTeam.starters : targetTeam.substitutes;
    const playerId = sourceList.pop();
    if (playerId !== undefined) targetList.push(playerId);
    return next;
  }

  const secondPopulatedTeam = next.findIndex(
    (team, index) => index > firstPopulatedTeam && team.starters.length + team.substitutes.length > 0
  );
  if (secondPopulatedTeam < 0) {
    const sourceTeam = next[firstPopulatedTeam];
    const sourceList = sourceTeam.starters.length > 1 ? sourceTeam.starters : sourceTeam.substitutes;
    if (sourceList.length > 1) {
      [sourceList[0], sourceList[1]] = [sourceList[1], sourceList[0]];
    }
    return next;
  }

  const firstTeam = next[firstPopulatedTeam];
  const secondTeam = next[secondPopulatedTeam];
  const firstList = firstTeam.starters.length > 0 ? firstTeam.starters : firstTeam.substitutes;
  const secondList = secondTeam.starters.length > 0 ? secondTeam.starters : secondTeam.substitutes;
  [firstList[0], secondList[0]] = [secondList[0], firstList[0]];
  return next;
}
