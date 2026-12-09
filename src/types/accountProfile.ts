export interface PlayerGameAccount {
  game: string;
  inGameName: string;
  rank: string;
}

export interface PlayerSocialLink {
  platform: string;
  url: string;
}

export interface PlayerProfilePrivacy {
  visible: boolean;
  showRealName: boolean;
  showUniversity: boolean;
  showGameAccounts: boolean;
  showSocialLinks: boolean;
}

export interface PlayerAccountProfile {
  username: string;
  avatarUrl: string;
  fullName: string;
  university: string;
  department: string;
  bio: string;
  games: PlayerGameAccount[];
  socialLinks: PlayerSocialLink[];
  privacy: PlayerProfilePrivacy;
}

export const EMPTY_PLAYER_ACCOUNT_PROFILE: PlayerAccountProfile = {
  username: '',
  avatarUrl: '',
  fullName: '',
  university: '',
  department: '',
  bio: '',
  games: [],
  socialLinks: [],
  privacy: {
    visible: false,
    showRealName: false,
    showUniversity: false,
    showGameAccounts: false,
    showSocialLinks: false,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function safeHttpUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : '';
  } catch {
    return '';
  }
}

export function readPlayerAccountProfile(metadata: unknown): PlayerAccountProfile {
  if (!isRecord(metadata) || !isRecord(metadata.player_profile)) {
    return EMPTY_PLAYER_ACCOUNT_PROFILE;
  }

  const raw = metadata.player_profile;
  const rawPrivacy = isRecord(raw.privacy) ? raw.privacy : {};
  const games = Array.isArray(raw.games)
    ? raw.games.slice(0, 8).filter(isRecord).map((game) => ({
        game: readText(game.game, 60),
        inGameName: readText(game.inGameName, 60),
        rank: readText(game.rank, 40),
      })).filter((game) => game.game && game.inGameName)
    : [];
  const socialLinks = Array.isArray(raw.socialLinks)
    ? raw.socialLinks.slice(0, 8).filter(isRecord).map((link) => ({
        platform: readText(link.platform, 30),
        url: safeHttpUrl(readText(link.url, 300)),
      })).filter((link) => link.platform && link.url)
    : [];

  return {
    username: readText(raw.username, 30),
    avatarUrl: safeHttpUrl(readText(raw.avatarUrl, 500)),
    fullName: readText(raw.fullName, 100),
    university: readText(raw.university, 120),
    department: readText(raw.department, 120),
    bio: readText(raw.bio, 500),
    games,
    socialLinks,
    privacy: {
      visible: rawPrivacy.visible === true,
      showRealName: rawPrivacy.showRealName === true,
      showUniversity: rawPrivacy.showUniversity === true,
      showGameAccounts: rawPrivacy.showGameAccounts === true,
      showSocialLinks: rawPrivacy.showSocialLinks === true,
    },
  };
}

export function validatePlayerAccountProfile(profile: PlayerAccountProfile): string | null {
  const username = profile.username.trim();
  if (!/^[\p{L}\p{N}._-]{3,30}$/u.test(username)) {
    return 'Kullanıcı adı 3–30 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanın.';
  }
  if (
    profile.fullName.length > 100 ||
    profile.university.length > 120 ||
    profile.department.length > 120 ||
    profile.bio.length > 500
  ) {
    return 'Profil alanlarından biri izin verilen uzunluğu aşıyor.';
  }
  if (profile.avatarUrl && !safeHttpUrl(profile.avatarUrl)) {
    return 'Profil fotoğrafı için geçerli bir HTTP veya HTTPS adresi girin.';
  }
  if (profile.games.length > 8 || profile.socialLinks.length > 8) {
    return 'En fazla 8 oyun hesabı ve 8 sosyal bağlantı ekleyebilirsiniz.';
  }
  if (profile.games.some((game) =>
    !game.game.trim() ||
    !game.inGameName.trim() ||
    game.game.length > 60 ||
    game.inGameName.length > 60 ||
    game.rank.length > 40
  )) {
    return 'Her oyun hesabı için oyun ve oyun içi kullanıcı adı girilmelidir.';
  }
  if (profile.socialLinks.some((link) =>
    !link.platform.trim() ||
    link.platform.length > 30 ||
    link.url.length > 300 ||
    !safeHttpUrl(link.url)
  )) {
    return 'Sosyal bağlantılar geçerli HTTP veya HTTPS adresleri olmalıdır.';
  }
  return null;
}
