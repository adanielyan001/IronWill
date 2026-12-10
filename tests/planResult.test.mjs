import assert from "node:assert/strict";
import test from "node:test";
import { planLength, readPlan, recoverySteps } from "../lib/planResult.ts";

const start = "2026-12-31";

test("plans use an inclusive deadline and reject invalid calendar dates", () => {
  assert.equal(planLength(start, start), 1);
  assert.equal(planLength(start, "2027-01-01"), 2);
  assert.equal(planLength(start, "2027-02-01"), 30);
  for (const due of ["2026-12-30", "2027-02-30", "", "tomorrow"]) {
    assert.equal(planLength(start, due), 0);
  }
});

test("multi-day replies keep instructions and only renderable optional fields", () => {
  const tasks = readPlan({ days: [
    { day: 1, tasks: [null, { title: "  First  ", time: "08:30", min: 15, details: "Use page 3",
      resources: ["Book", {}], quiz: [{ q: "Q", a: "A" }, { q: 1 }] }] },
    { day: 2, tasks: [{ title: "Second", time: "29:10", min: 500 }] },
    { day: 2, tasks: [{ title: "Third" }] },
    { day: 4, tasks: [{ title: "Outside deadline" }] },
  ] }, start, 2, "batch");
  assert.deepEqual(tasks.map(task => task.title), ["First", "Second", "Third"]);
  assert.deepEqual(tasks.map(task => task.date), [start, "2027-01-01", "2027-01-01"]);
  assert.equal(new Set(tasks.map(task => task.id)).size, 3);
  assert.equal(tasks[0].details, "Use page 3");
  assert.deepEqual(tasks[0].resources, ["Book"]);
  assert.deepEqual(tasks[0].quiz, [{ q: "Q", a: "A" }]);
  assert.equal(tasks[0].time, "08:30");
  assert.equal(tasks[1].time, "18:00");
  assert.equal(tasks[1].min, 60);
});

test("legacy flat plans still work and unusable replies produce no tasks", () => {
  const [task] = readPlan({ tasks: [{ title: "First step" }] }, start, 1, "v1");
  assert.equal(task.date, start);
  assert.equal(task.min, 25);
  for (const response of [null, {}, { days: [null] }, { tasks: [{ title: {} }, { title: " " }] }]) {
    assert.deepEqual(readPlan(response, start, 1, "bad"), []);
  }
});

test("partial recovery accepts only returned titles with requested IDs", () => {
  const ids = new Set(["a", "b", "c"]);
  const result = { tasks: [{ id: "a", title: "  Read page 1  " }, { id: "b", title: " " },
    { id: "unknown", title: "Wrong task" }, null] };
  assert.deepEqual([...recoverySteps(result, ids)], [["a", "Read page 1"]]);
  assert.equal(recoverySteps({}, ids).size, 0);
});
