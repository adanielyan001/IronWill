import assert from "node:assert/strict";
import test from "node:test";
import { estimateTravelMinutes } from "../lib/routeEstimate.ts";

const origin = { latitude: 40.1, longitude: 44.5 };
const destination = { latitude: 40.11, longitude: 44.5 };

test("travel time estimates increase for slower travel modes", () => {
  const walking = estimateTravelMinutes(origin, destination, "walking");
  const bicycle = estimateTravelMinutes(origin, destination, "bicycle");
  const car = estimateTravelMinutes(origin, destination, "car");

  assert.ok(walking > bicycle);
  assert.ok(bicycle > car);
});

test("uses plausible current speed and falls back when it conflicts with the mode", () => {
  const averageCarSpeed = estimateTravelMinutes(origin, destination, "car");
  const currentCarSpeed = estimateTravelMinutes(origin, destination, "car", 60);
  const walkingAtCarSpeed = estimateTravelMinutes(origin, destination, "walking", 60);
  const averageWalkingSpeed = estimateTravelMinutes(origin, destination, "walking");

  assert.ok(currentCarSpeed < averageCarSpeed);
  assert.equal(walkingAtCarSpeed, averageWalkingSpeed);
});

test("same-point legs have zero estimated travel time", () => {
  assert.equal(estimateTravelMinutes(origin, origin, "car"), 0);
});

test("rejects unsupported travel modes", () => {
  assert.throws(
    () => estimateTravelMinutes(origin, destination, "train"),
    /Unsupported travel mode/
  );
});
