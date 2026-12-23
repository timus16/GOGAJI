const ACTIVE_USER_MARKER = "gogaji.activeUserId.v1";

const PERSONAL_EXACT_KEYS = [
  "gogaji.activeChart.v1",
  "gogaji.profiles",
  "gogaji.keys",
  "gogaji.intent",
  "gogaji.previousFailure",
  "gogaji.crm.index",
  "nc.samudrika.tracker",
  "nc_regional_state_v1",
  "nc.master.unlocked",
] as const;

const PERSONAL_PREFIXES = [
  "gogaji.crm.",
  "nc.samudrika.",
  "nc.regional.",
  "nc.master.",
  "gogaji.activeChart.",
  "gogaji.profiles",
  "gogaji.keys",
  "gogaji.intent",
  "gogaji.previousFailure",
  "lead_",
] as const;

let currentUserIdMemory: string | null = null;

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
      ? window.localStorage
      : null;
  } catch {
    return null;
  }
}

export function getActiveUserScopeId(): string | null {
  if (currentUserIdMemory) return currentUserIdMemory;
  const ls = safeLocalStorage();
  if (!ls) return null;
  try {
    const val = ls.getItem(ACTIVE_USER_MARKER);
    if (val && val !== "guest") return val;
  } catch {
    /* ignore */
  }
  return null;
}

export function userScopedKey(baseKey: string, userId?: string | null): string {
  const resolved = userId !== undefined ? userId : getActiveUserScopeId();
  return resolved ? `${baseKey}::u:${resolved}` : `${baseKey}::guest`;
}

/**
 * Removes all personal user-generated browser data (charts, profiles, BYOK keys,
 * CRM notes, Samudrika tracker) so another user on the same device never sees it.
 * Theme/language/motion UI preferences are intentionally preserved.
 */
export function clearAllUserLocalData(): void {
  const ls = safeLocalStorage();
  if (!ls) return;
  try {
    for (const key of PERSONAL_EXACT_KEYS) {
      ls.removeItem(key);
    }
    const toRemove: string[] = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (!k) continue;
      if (PERSONAL_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      ls.removeItem(k);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nc:user-data-cleared"));
    }
  } catch {
    /* storage blocked */
  }
}

/**
 * Syncs the browser's active user scope whenever authentication changes.
 * Returns true if the active identity changed (triggering cleanup of the old user's data).
 */
export function syncActiveUserScope(nextUserId: string | null): boolean {
  const ls = safeLocalStorage();
  const nextMarker = nextUserId ? nextUserId : "guest";
  let prevMarker: string | null = null;
  try {
    prevMarker = ls?.getItem(ACTIVE_USER_MARKER) ?? null;
  } catch {
    prevMarker = null;
  }

  const changed = prevMarker !== null && prevMarker !== nextMarker;
  currentUserIdMemory = nextUserId;

  if (changed) {
    clearAllUserLocalData();
  }

  try {
    ls?.setItem(ACTIVE_USER_MARKER, nextMarker);
  } catch {
    /* ignore */
  }

  if (changed && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nc:user-scope-changed", { detail: { userId: nextUserId } }));
  }

  return changed;
}
