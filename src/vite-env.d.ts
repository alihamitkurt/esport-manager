/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DISCORD_INVITE_URL?: string;
  readonly VITE_PLATFORM_NAME?: string;
  readonly VITE_PLATFORM_DESCRIPTION?: string;
  readonly VITE_PLATFORM_LOGO_URL?: string;
  readonly VITE_REQUIRE_EMAIL_VERIFICATION?: string;
}
