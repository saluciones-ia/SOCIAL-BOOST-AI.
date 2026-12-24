export const THEME_STORAGE_KEY = "sba.appearance";
export const THEME_USER_PREFIX = "sba.appearance.user.";

export const THEME_PREFERENCES = ["dark", "light", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = "dark" | "light";

export type ThemeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "dark" || value === "light" || value === "system";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

export function readDevicePreference(storage: ThemeStorage): ThemePreference {
  const value = storage.getItem(THEME_STORAGE_KEY);
  return isThemePreference(value) ? value : "dark";
}

/** Prefer the signed-in user's choice. If they have none yet, adopt the device choice. */
export function preferenceForUser(storage: ThemeStorage, userId: string): ThemePreference {
  const own = storage.getItem(THEME_USER_PREFIX + userId);
  if (isThemePreference(own)) return own;
  return readDevicePreference(storage);
}

export function writePreference(storage: ThemeStorage, preference: ThemePreference, userId?: string | null): void {
  storage.setItem(THEME_STORAGE_KEY, preference);
  if (userId) storage.setItem(THEME_USER_PREFIX + userId, preference);
}

/** Runs before paint. Keeps the device key in sync with the first screen. */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(p!=="light"&&p!=="system"&&p!=="dark")p="dark";var dark=window.matchMedia("(prefers-color-scheme: dark)").matches;var r=p==="system"?(dark?"dark":"light"):p;document.documentElement.setAttribute("data-theme",r);}catch(e){}})();`;
