import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  clearAllUserLocalData,
  getActiveUserScopeId,
  syncActiveUserScope,
  userScopedKey,
} from "./user-storage";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
    removeItem(k: string) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };
}

describe("user-storage cross-account isolation", () => {
  const mem = createMemoryStorage();

  beforeEach(() => {
    mem.clear();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: mem,
      dispatchEvent: () => true,
    };
    syncActiveUserScope(null);
  });

  it("partitions storage keys strictly by user id", () => {
    assert.equal(userScopedKey("gogaji.profiles", "userA"), "gogaji.profiles::u:userA");
    assert.equal(userScopedKey("gogaji.profiles", "userB"), "gogaji.profiles::u:userB");
    assert.equal(userScopedKey("gogaji.profiles", null), "gogaji.profiles::guest");
  });

  it("wipes old user data automatically when switching accounts", () => {
    syncActiveUserScope("userA");
    assert.equal(getActiveUserScopeId(), "userA");
    mem.setItem("gogaji.activeChart.v1::u:userA", '{"secret":"A"}');
    mem.setItem("gogaji.profiles::u:userA", '[{"name":"User A"}]');
    mem.setItem("gogaji.keys::u:userA", '{"gemini":"AIzaFakeTest"}');
    mem.setItem("nc.samudrika.upaya.face.sun::u:userA", "[1,2]");
    mem.setItem("nc.studioTheme", "indigo");

    const changed = syncActiveUserScope("userB");
    assert.equal(changed, true);
    assert.equal(getActiveUserScopeId(), "userB");
    assert.equal(mem.getItem("gogaji.activeChart.v1::u:userA"), null);
    assert.equal(mem.getItem("gogaji.profiles::u:userA"), null);
    assert.equal(mem.getItem("gogaji.keys::u:userA"), null);
    assert.equal(mem.getItem("nc.samudrika.upaya.face.sun::u:userA"), null);
    // UI theme preference stays intact
    assert.equal(mem.getItem("nc.studioTheme"), "indigo");
  });

  it("clears all personal keys on explicit logout while keeping UI preferences", () => {
    mem.setItem("gogaji.profiles", "legacy");
    mem.setItem("gogaji.keys", '{"gemini":"old"}');
    mem.setItem("gogaji.crm.lead1", "{}");
    mem.setItem("nc.lang", "hi");
    clearAllUserLocalData();
    assert.equal(mem.getItem("gogaji.profiles"), null);
    assert.equal(mem.getItem("gogaji.keys"), null);
    assert.equal(mem.getItem("gogaji.crm.lead1"), null);
    assert.equal(mem.getItem("nc.lang"), "hi");
  });
});
