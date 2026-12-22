import assert from "node:assert/strict";
import test from "node:test";
import { findArchiveStops } from "../lib/movementArchiveStops.ts";

const point = (latitude, longitude, timestamp) => ({ latitude, longitude, timestamp });

test("records a stop after five stationary minutes", () => {
  const stops = findArchiveStops([
    point(40, -74, 0),
    point(40.00005, -74, 5 * 60_000),
  ]);

  assert.equal(stops.length, 1);
  assert.equal(stops[0].arrival, 0);
  assert.equal(stops[0].departure, 5 * 60_000);
});

test("ignores brief pauses and separates stops after moving away", () => {
  const stops = findArchiveStops([
    point(40, -74, 0),
    point(40, -74, 2 * 60_000),
    point(40.01, -74, 3 * 60_000),
    point(40.01005, -74, 8 * 60_000),
  ]);

  assert.equal(stops.length, 1);
  assert.equal(stops[0].arrival, 3 * 60_000);
  assert.equal(stops[0].departure, 8 * 60_000);
});

test("returns no stops when there are no location samples", () => {
  assert.deepEqual(findArchiveStops([]), []);
});
