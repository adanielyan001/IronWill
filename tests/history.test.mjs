import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(":memory:");
const adapter = {
  execAsync: sql => db.exec(sql),
  getFirstAsync: (sql, ...args) => db.prepare(sql).get(...args),
  getAllAsync: (sql, ...args) => db.prepare(sql).all(...args),
  runAsync: (sql, ...args) => db.prepare(sql).run(...args),
  async withTransactionAsync(fn) {
    db.exec("BEGIN");
    try { await fn(); db.exec("COMMIT"); }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  },
};
mock.module("expo-sqlite", { exports: { openDatabaseAsync: async () => adapter } });
const store = await import("../lib/history.ts");

test("migrates once, atomically stores state and events, and restores reviews and saved context", async () => {
  const task = { id: "t", title: "Read", date: "2026-11-23", time: "10:00", min: 25, done: false };
  const migrated = await store.restoreState(async () => ({ tasks: [task], xp: 0 }));
  const exchange = { id: "1", question: "When?", answer: "After school." };
  const update = { ...migrated, tasks: [{ ...task, archived: true }], savedExchanges: [exchange], xp: 10 };
  const saved = await store.commitState(migrated, update, { kind: "plan.generated" });
  const read = () => store.restoreState(() => assert.fail("Legacy migration repeated"));
  assert.deepEqual(await read(), saved);
  assert.equal((await store.recentEvents()).filter(e => e.kind === "task.imported").length, 1);
  await assert.rejects(store.commitState(migrated, update), store.StateConflict);
  db.exec("CREATE TRIGGER fail_event BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'write error'); END");
  await assert.rejects(store.commitState(saved, { ...saved, xp: 20 }, { kind: "energy" }));
  assert.deepEqual(await read(), saved);
  db.exec("DROP TRIGGER fail_event");
  await Promise.all(["deck-a", "deck-b", "deck-a"].map((subject, index) => store.recordEvent({
    kind: "card.review", subject, data: { index: 0, remembered: index === 2 },
  })));
  const fresh = await import("../lib/history.ts?restart");
  assert.deepEqual((await fresh.cardReviews("deck-a")).map(row => JSON.parse(row.data).remembered), [false, true]);
  assert.deepEqual((await fresh.restoreState(() => assert.fail())).savedExchanges, [exchange]);
  assert.equal((await fresh.recentEvents(1)).length, 1);
});
