import assert from "node:assert/strict";
import test from "node:test";
import { parseStoredRoutePlan } from "../lib/routePlanStorage.ts";

test("returns an empty route when nothing has been saved", () => {
  assert.deepEqual(parseStoredRoutePlan(null), { origin: null, stops: [] });
});

test("restores a saved route including transport modes", () => {
  const plan = {
    version: 1,
    origin: { latitude: 40.1, longitude: 44.5 },
    stops: [{
      id: 3,
      latitude: 40.2,
      longitude: 44.6,
      title: "Main Street",
      mode: "bicycle",
      dwellMinutes: 135,
    }],
  };
  assert.deepEqual(parseStoredRoutePlan(JSON.stringify(plan)), {
    origin: plan.origin,
    stops: plan.stops,
  });
});

test("keeps older stops unset and rejects invalid dwell durations", () => {
  const legacyPlan = {
    version: 1,
    origin: null,
    stops: [{ id: 1, latitude: 40.1, longitude: 44.5, title: "Old stop", mode: null }],
  };
  assert.equal(parseStoredRoutePlan(JSON.stringify(legacyPlan)).stops[0].dwellMinutes, undefined);
  assert.throws(
    () => parseStoredRoutePlan(JSON.stringify({
      ...legacyPlan,
      stops: [{ ...legacyPlan.stops[0], dwellMinutes: -15 }],
    })),
    /invalid format/
  );
});

test("rejects malformed or duplicate route stops", () => {
  assert.throws(
    () => parseStoredRoutePlan(JSON.stringify({
      version: 1,
      origin: null,
      stops: [{ id: 1, latitude: 200, longitude: 44.5, title: "Invalid", mode: null }],
    })),
    /invalid format/
  );
  assert.throws(
    () => parseStoredRoutePlan(JSON.stringify({
      version: 1,
      origin: null,
      stops: [
        { id: 1, latitude: 40.1, longitude: 44.5, title: "A", mode: null },
        { id: 1, latitude: 40.2, longitude: 44.6, title: "B", mode: "car" },
      ],
    })),
    /duplicate stop IDs/
  );
});
