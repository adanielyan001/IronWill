import assert from "node:assert/strict";
import test from "node:test";
import { parseDailyReminderTime } from "../lib/reminderTime.ts";

test("parses valid local reminder times", () => {
  assert.deepEqual(parseDailyReminderTime("00:00"), { hour: 0, minute: 0 });
  assert.deepEqual(parseDailyReminderTime("20:45"), { hour: 20, minute: 45 });
  assert.deepEqual(parseDailyReminderTime("23:59"), { hour: 23, minute: 59 });
});

test("rejects malformed or out-of-range reminder times", () => {
  for (const value of ["24:00", "12:60", "8:00", "8pm", ""]) {
    assert.throws(() => parseDailyReminderTime(value), /HH:MM/);
  }
});
