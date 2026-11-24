import assert from "node:assert/strict";
import test from "node:test";
import { dailyTasks, localDay, replaceDayPlan, scheduleTasks } from "../lib/planner.ts";
import { completeExpiredFocus } from "../lib/focus.ts";

test("overnight, overlapping, single-time and retained task conflicts produce stable slots", () => {
  const tasks = Array.from({ length: 4 }, () => ({ time: "06:00", min: 30 }));
  const schedule = { sleep: "23:00 – 07:00", school: "7:15-08:00", work: "07:45—09:00", training: "09:30" };
  const allocate = () => scheduleTasks(tasks, schedule, [{ time: "10:00", min: 20 }], 360);
  assert.deepEqual(allocate().map(t => t.time), ["09:00", "10:20", "10:50", "11:20"]);
  assert.deepEqual(allocate(), allocate());
});

test("falls back to an earlier available slot and keeps overflow unscheduled", () => {
  const tasks = [{ time: "23:55", min: 20 }, { time: "??", min: 60 }];
  assert.deepEqual(scheduleTasks(tasks, { sleep: "21:00-07:00" }, [], 20 * 60 + 30).map(t => t.time), ["20:30", ""]);
  assert.equal(localDay(new Date(2026, 10, 25, 0, 5)), "2026-11-25");
});

test("regeneration preserves original history, completed tasks and an ongoing quick session", () => {
  const day = "2026-11-25";
  const make = (id, options = {}) => ({ id, title: id, done: false, date: day, time: "08:30", min: 25, ...options });
  const history = [make("yesterday", { date: "2026-11-24" }), make("unfinished", { quickSteps: 2 }), make("finished", { done: true }), make("active")];
  const fresh = replaceDayPlan(history, dailyTasks([{ title: "Next", time: "08:45", min: 5 }]), {}, day, 480, "active");
  assert.deepEqual(fresh.slice(0, 4), [history[0], { ...history[1], archived: true }, history[2], history[3]]);
  assert.equal(fresh[4].time, "08:55");
  assert.equal(history[1].archived, undefined);
  assert.throws(() => dailyTasks([]));
  assert.throws(() => dailyTasks([{ title: null }]));
});

test("restored focus credits its actual duration once, including after a long suspension", () => {
  const running = { focusSession: { minutes: 50, endsAt: 5000 }, focusMinutes: 25, focusSessions: 1, xp: 20 };
  assert.equal(completeExpiredFocus(running, 4999), running);
  const finished = completeExpiredFocus(JSON.parse(JSON.stringify(running)), 1200000);
  assert.deepEqual(finished, { focusSession: undefined, focusMinutes: 75, focusSessions: 2, xp: 40 });
  assert.equal(completeExpiredFocus(finished, 1300000), finished);
});
