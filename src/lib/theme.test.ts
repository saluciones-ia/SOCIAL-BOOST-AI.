import assert from "node:assert/strict";
import test from "node:test";
import {
  THEME_BOOT_SCRIPT,
  THEME_STORAGE_KEY,
  THEME_USER_PREFIX,
  preferenceForUser,
  readDevicePreference,
  resolveTheme,
  writePreference,
  type ThemeStorage,
} from "./theme.ts";

function memory(): ThemeStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

test("resolveTheme follows the device only in automatic mode", () => {
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
});

test("missing preference defaults to dark and ignores junk", () => {
  const storage = memory();
  assert.equal(readDevicePreference(storage), "dark");
  storage.setItem(THEME_STORAGE_KEY, "sepia");
  assert.equal(readDevicePreference(storage), "dark");
  storage.setItem(THEME_STORAGE_KEY, "light");
  assert.equal(readDevicePreference(storage), "light");
});

test("a user keeps their own choice and a new user inherits the device", () => {
  const storage = memory();
  writePreference(storage, "light", "ana");
  writePreference(storage, "dark", "luis");
  assert.equal(preferenceForUser(storage, "ana"), "light");
  assert.equal(preferenceForUser(storage, "luis"), "dark");
  assert.equal(storage.getItem(THEME_STORAGE_KEY), "dark");
  assert.equal(preferenceForUser(storage, "nueva"), "dark");
});

test("boot script reads the device key and supports the three modes", () => {
  assert.match(THEME_BOOT_SCRIPT, new RegExp(THEME_STORAGE_KEY));
  assert.match(THEME_BOOT_SCRIPT, /system/);
  assert.match(THEME_BOOT_SCRIPT, /data-theme/);
  assert.match(THEME_USER_PREFIX, /^sba\.appearance\.user\.$/);
});
