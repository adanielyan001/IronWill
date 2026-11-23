import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

const records = new Map();
const storage = {
  async getAllKeys() { return [...records.keys()]; },
  async getItem(key) { return records.get(key) ?? null; },
  async multiGet(keys) { return keys.map(key => [key, records.get(key) ?? null]); },
  async setItem(key, value) { records.set(key, value); },
  async removeItem(key) { records.delete(key); },
};
mock.module("@react-native-async-storage/async-storage", { defaultExport: storage });
const { loadDecks, saveDeck, renameDeck, deleteDeck } = await import("../lib/studyDecks.ts");
const cards = [{ q: "Հարց", a: "Ответ" }, { q: "Q2", a: "A2" }];
beforeEach(() => records.clear());

test("concurrent same-title decks survive a fresh module load with their cards in order", async () => {
  const decks = await Promise.all(Array.from({ length: 45 }, () => saveDeck(" Թեստ ", cards)));
  assert.equal(new Set(decks.map(d => d.id)).size, 45);
  const fresh = await import("../lib/studyDecks.ts?restart");
  const restored = await fresh.loadDecks();
  assert.equal(restored.decks.length, 45);
  for (const deck of restored.decks) {
    assert.equal(deck.title, "Թեստ");
    assert.deepEqual(deck.cards, cards);
  }
});

test("rename and delete affect only the selected deck", async () => {
  const first = await saveDeck("Deck", cards);
  const other = await saveDeck("Deck", cards);
  await assert.rejects(renameDeck(first.id, "  "));
  const changed = await renameDeck(first.id, "Updated");
  assert.deepEqual(changed.cards, cards);
  assert.equal(changed.createdAt, first.createdAt);
  assert.equal(changed.title, "Updated");
  await deleteDeck(first.id);
  assert.deepEqual((await loadDecks()).decks, [other]);
});

test("malformed records survive operations on readable decks", async () => {
  const key = "ironwill:study:decks:v1:bad";
  records.set(key, "{");
  records.set("settings", "unchanged");
  const valid = await saveDeck("Deck", cards);
  assert.deepEqual(await loadDecks(), { decks: [valid], unreadable: true });
  await assert.rejects(renameDeck("bad", "Replacement"));
  await deleteDeck(valid.id);
  assert.equal(records.get(key), "{");
  assert.equal(records.get("settings"), "unchanged");
});

test("failed reads and writes reject and can be retried", async t => {
  const fail = () => { throw new Error("Storage unavailable"); };
  const read = t.mock.method(storage, "getAllKeys", fail);
  await assert.rejects(loadDecks());
  read.mock.restore();
  const write = t.mock.method(storage, "setItem", fail);
  await assert.rejects(saveDeck("Retry", cards));
  assert.equal(records.size, 0);
  write.mock.restore();
  const deck = await saveDeck("Retry", cards);
  assert.deepEqual((await loadDecks()).decks, [deck]);
});

test("invalid input does not write anything", async () => {
  await assert.rejects(saveDeck(" ", cards));
  await assert.rejects(saveDeck("Deck", [{ q: "Q", a: " " }]));
  assert.deepEqual(await loadDecks(), { decks: [], unreadable: false });
});
