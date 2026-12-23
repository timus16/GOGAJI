import test from "node:test";
import assert from "node:assert/strict";
import {
  computeRegionalPanchanga,
  REGIONAL_NAKSHATRA_NAMES,
  REGIONAL_SYSTEMS,
} from "./regional-calculations";
import { INDIAN_STATES, STATE_FALLBACK_COORDS } from "~/content/regional";

test("all 36 Indian states and UTs have valid scripts and fallback coords", () => {
  assert.equal(INDIAN_STATES.length, 36);
  for (const state of INDIAN_STATES) {
    assert.equal(state.rashis.length, 12, `${state.state} must have 12 rashis`);
    assert.equal(state.nakshatras.length, 27, `${state.state} must have 27 nakshatras`);
    assert.ok(STATE_FALLBACK_COORDS[state.state], `${state.state} missing fallback coords`);
  }
  assert.ok(Object.keys(REGIONAL_NAKSHATRA_NAMES.tamil).length === 27);
  assert.ok(Object.keys(REGIONAL_NAKSHATRA_NAMES.bengali).length === 27);
  assert.ok(Object.keys(REGIONAL_NAKSHATRA_NAMES.malayalam).length === 27);
  assert.ok(REGIONAL_SYSTEMS.every((s) => !("flag" in s)));
});

test("solar new year (Tamil Puthandu) flips at sidereal Mesa sankranti", () => {
  const before = computeRegionalPanchanga(
    { name: "Test", date: "2025-04-12", time: "10:00", place: "Tamil Nadu", latitude: 13.0827, longitude: 80.2707, timezone: "Asia/Kolkata" },
    "tamil",
  );
  const after = computeRegionalPanchanga(
    { name: "Test", date: "2025-04-16", time: "10:00", place: "Tamil Nadu", latitude: 13.0827, longitude: 80.2707, timezone: "Asia/Kolkata" },
    "tamil",
  );
  assert.equal(before.newYear.precision, "engine-boundary");
  assert.equal(before.newYear.passed, false);
  assert.equal(after.newYear.passed, true);
  assert.equal(after.year.value, before.year.value + 1);
  assert.equal(after.samvatsara, "Viśvāvasu");
  assert.equal(before.samvatsara, "Krodhin");
});

test("Kerala Kolla Varsam rolls over at Chingam (sidereal Sun 120 deg)", () => {
  const before = computeRegionalPanchanga(
    { name: "Test", date: "2025-08-14", time: "10:00", place: "Kerala", latitude: 8.5241, longitude: 76.9366, timezone: "Asia/Kolkata" },
    "malayalam",
  );
  const after = computeRegionalPanchanga(
    { name: "Test", date: "2025-08-20", time: "10:00", place: "Kerala", latitude: 8.5241, longitude: 76.9366, timezone: "Asia/Kolkata" },
    "malayalam",
  );
  assert.equal(before.secondaryEra?.label, "Kolla Varṣam");
  assert.equal(before.secondaryEra?.value, "1200 ME");
  assert.equal(after.secondaryEra?.value, "1201 ME");
});

test("Bengali Bangabda rolls over at Poila Boisakh (Mesa sankranti)", () => {
  const before = computeRegionalPanchanga(
    { name: "Test", date: "2025-04-12", time: "10:00", place: "West Bengal", latitude: 22.5726, longitude: 88.3639, timezone: "Asia/Kolkata" },
    "bengali",
  );
  const after = computeRegionalPanchanga(
    { name: "Test", date: "2025-04-16", time: "10:00", place: "West Bengal", latitude: 22.5726, longitude: 88.3639, timezone: "Asia/Kolkata" },
    "bengali",
  );
  assert.equal(before.secondaryEra?.value, "1431 BS");
  assert.equal(after.secondaryEra?.value, "1432 BS");
});

test("Gujarat Bestu Varas (Kartika) stays prior Vikram Samvat in Jan and advances in Nov", () => {
  const jan = computeRegionalPanchanga(
    { name: "Test", date: "2024-01-15", time: "10:00", place: "Gujarat", latitude: 23.0225, longitude: 72.5714, timezone: "Asia/Kolkata" },
    "north-indian",
  );
  const nov = computeRegionalPanchanga(
    { name: "Test", date: "2024-11-15", time: "10:00", place: "Gujarat", latitude: 23.0225, longitude: 72.5714, timezone: "Asia/Kolkata" },
    "north-indian",
  );
  assert.equal(jan.year.value, 2080);
  assert.equal(nov.year.value, 2081);
});

test("Chaitra new year does not prematurely advance before Chaitra Sukla 1 in early April", () => {
  // 2024-04-02 is still Phalguna (Chaitra Sukla 1 was 2024-04-09).
  const earlyApr = computeRegionalPanchanga(
    { name: "Test", date: "2024-04-02", time: "10:00", place: "Maharashtra", latitude: 19.076, longitude: 72.8777, timezone: "Asia/Kolkata" },
    "north-indian",
  );
  assert.equal(earlyApr.newYear.passed, false);
  assert.equal(earlyApr.year.value, 1945);
});
