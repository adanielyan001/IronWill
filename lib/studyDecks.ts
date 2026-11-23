import AsyncStorage from "@react-native-async-storage/async-storage";

export interface Flashcard { q: string; a: string }
export interface SavedDeck {
  id: string;
  title: string;
  cards: Flashcard[];
  createdAt: string;
  updatedAt: string;
}

const prefix = "ironwill:study:decks:v1:";
let pending: Promise<void> = Promise.resolve();

// Include reads so a tab reopened during a write sees the committed result.
function serial<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation);
  pending = result.then(() => {}, () => {});
  return result;
}

export function validCards(value: unknown): value is Flashcard[] {
  return Array.isArray(value) && value.length > 0 && value.every(c =>
    typeof c?.q === "string" && c.q.trim() && typeof c?.a === "string" && c.a.trim());
}

function decode(key: string, raw: string | null): SavedDeck | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (typeof d?.id === "string" && prefix + d.id === key &&
        typeof d.title === "string" && d.title.trim() && validCards(d.cards) &&
        [d.createdAt, d.updatedAt].every(t => typeof t === "string" && Number.isFinite(Date.parse(t)))) return d;
  } catch { /* Leave unreadable records untouched. */ }
  return null;
}

export function loadDecks() {
  return serial(async () => {
    const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix));
    const decks: SavedDeck[] = [];
    let unreadable = false;
    for (let i = 0; i < keys.length; i += 20) {
      for (const [key, raw] of await AsyncStorage.multiGet(keys.slice(i, i + 20))) {
        const deck = decode(key, raw);
        if (deck) decks.push(deck);
        else unreadable = true;
      }
    }
    return { decks: decks.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), unreadable };
  });
}

export function saveDeck(title: string, cards: Flashcard[]) {
  return serial(async () => {
    if (!title.trim() || !validCards(cards)) throw new Error("Invalid deck");
    let id: string;
    do {
      id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    } while (await AsyncStorage.getItem(prefix + id) !== null);
    const now = new Date().toISOString();
    const deck = { id, title: title.trim(), cards, createdAt: now, updatedAt: now };
    await AsyncStorage.setItem(prefix + id, JSON.stringify(deck));
    return deck;
  });
}

export function renameDeck(id: string, title: string) {
  return serial(async () => {
    const key = prefix + id;
    const deck = decode(key, await AsyncStorage.getItem(key));
    if (!deck || !title.trim()) throw new Error("Invalid deck");
    if (deck.title === title.trim()) return deck;
    const renamed = { ...deck, title: title.trim(), updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(key, JSON.stringify(renamed));
    return renamed;
  });
}

export function deleteDeck(id: string) {
  return serial(() => AsyncStorage.removeItem(prefix + id));
}
