import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { State, Task } from "./home";

export class StateConflict extends Error {}

export type EventInput = { kind: string; subject?: string; data?: object; at?: string };
export type HistoryRow = { id: number; kind: string; subject: string; at: string; data: string };

let opening: Promise<SQLiteDatabase> | undefined;
function database() {
  opening ??= (async () => {
    const db = await openDatabaseAsync("ironwill.db");
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY, kind TEXT NOT NULL, subject TEXT NOT NULL, at TEXT NOT NULL, data TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS events_kind_subject ON events(kind, subject, id);
      CREATE INDEX IF NOT EXISTS events_at ON events(at);
    `);
    return db;
  })().catch(error => { opening = undefined; throw error; });
  return opening;
}

// Keep reads and writes on this connection outside each other's transactions.
let pending = Promise.resolve();
function serial<T>(operation: (db: SQLiteDatabase) => Promise<T>) {
  const result = pending.then(database).then(operation);
  pending = result.then(() => {}, () => {});
  return result;
}

async function insertEvent(db: SQLiteDatabase, event: EventInput) {
  await db.runAsync("INSERT INTO events(kind,subject,at,data) VALUES(?,?,?,?)",
    event.kind, event.subject ?? "", event.at ?? new Date().toISOString(), JSON.stringify(event.data ?? {}));
}

export function recordEvent(event: EventInput) {
  return serial(db => insertEvent(db, event));
}

export function recentEvents(limit = 30) {
  return serial(db => db.getAllAsync<HistoryRow>("SELECT * FROM events ORDER BY id DESC LIMIT ?", limit));
}

export function cardReviews(deckId: string) {
  return serial(db => db.getAllAsync<HistoryRow>(
    "SELECT * FROM events WHERE kind='card.review' AND subject=? ORDER BY id", deckId));
}

async function persist(db: SQLiteDatabase, before: Task[], state: State, event?: EventInput, importing = false) {
  const { tasks, storageRevision = 0, ...profile } = state;
  const old = new Map(before.map(task => [task.id, task]));
  if (importing) {
    await db.runAsync("INSERT INTO app_state VALUES(1,0,?)", JSON.stringify(profile));
  } else {
    const result = await db.runAsync("UPDATE app_state SET data=?, revision=revision+1 WHERE id=1 AND revision=?",
      JSON.stringify(profile), storageRevision);
    if (!result.changes) throw new StateConflict();
  }
  for (const task of tasks) {
    const previous = old.get(task.id);
    if (previous === task) continue;
    await db.runAsync("INSERT INTO tasks VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data", task.id, JSON.stringify(task));
    let kind = "task.updated";
    if (importing) kind = "task.imported";
    else if (!previous) kind = "task.created";
    else if (!previous.archived && task.archived) kind = "task.archived";
    else if (previous.done !== task.done) kind = task.done ? "task.completed" : "task.reopened";
    await insertEvent(db, { kind, subject: task.id, data: { title: task.title, date: task.date, done: task.done, min: task.min, time: task.time } });
  }
  if (event) await insertEvent(db, event);
}

export function restoreState(legacy: () => Promise<State>): Promise<State> {
  return serial(async db => {
    let result!: State;
    await db.withTransactionAsync(async () => {
      const row = await db.getFirstAsync<{ revision: number; data: string }>("SELECT revision,data FROM app_state WHERE id=1");
      if (row) {
        const tasks = await db.getAllAsync<{ data: string }>("SELECT data FROM tasks ORDER BY rowid");
        result = { ...JSON.parse(row.data), storageRevision: row.revision, tasks: tasks.map(task => JSON.parse(task.data)) };
      } else {
        result = { ...await legacy(), storageRevision: 0 };
        await persist(db, [], result, undefined, true);
      }
    });
    return result;
  });
}

export function commitState(previous: State, state: State, event?: EventInput) {
  return serial(async db => {
    await db.withTransactionAsync(() => persist(db, previous.tasks, state, event));
    return { ...state, storageRevision: (previous.storageRevision ?? 0) + 1 };
  });
}
