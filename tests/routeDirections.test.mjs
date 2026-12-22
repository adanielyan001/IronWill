import assert from "node:assert/strict";
import test from "node:test";
import { buildOpenStreetMapRouteUrl, getRoadRoute } from "../lib/routeDirections.ts";

const origin = { latitude: 40.1, longitude: 44.5 };
const destination = { latitude: 40.2, longitude: 44.6 };

test("builds an OpenStreetMap routing URL for each travel mode", () => {
  assert.match(buildOpenStreetMapRouteUrl(origin, destination, "car"), /routed-car/);
  assert.match(buildOpenStreetMapRouteUrl(origin, destination, "motorcycle"), /routed-car/);
  assert.match(buildOpenStreetMapRouteUrl(origin, destination, "bicycle"), /routed-bike/);
  assert.match(buildOpenStreetMapRouteUrl(origin, destination, "walking"), /routed-foot/);
  assert.match(
    buildOpenStreetMapRouteUrl(origin, destination, "car"),
    /44\.5,40\.1;44\.6,40\.2/
  );
});

test("decodes GeoJSON route coordinates into map coordinates", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: "Ok",
    routes: [{
      geometry: {
        coordinates: [
          [44.5, 40.1],
          [44.55, 40.15],
          [44.6, 40.2],
        ],
      },
    }],
  }), { status: 200 });

  try {
    assert.deepEqual(await getRoadRoute(origin, destination, "car"), [
      { longitude: 44.5, latitude: 40.1 },
      { longitude: 44.55, latitude: 40.15 },
      { longitude: 44.6, latitude: 40.2 },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects unsuccessful routing responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: "NoRoute",
    message: "No route found",
  }), { status: 200 });

  try {
    await assert.rejects(
      getRoadRoute(origin, destination, "walking"),
      /No route found/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
