import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Lang, tr } from "../../lib/i18n";
import { AppColors, makeStyles } from "../../lib/theme";
import { ai } from "../../lib/ai";
import { cardReviews, recordEvent } from "../../lib/history";
import { featureCopy } from "../../lib/featureCopy";
import { studyCopy } from "../../lib/studyCopy";
import { deleteDeck, Flashcard, loadDecks, renameDeck, SavedDeck, saveDeck, validCards } from "../../lib/studyDecks";
import { Card, Button } from "./Shared";

type Props = { lang: Lang; styles: ReturnType<typeof makeStyles>; colors: AppColors; accent: string };

function Review({ cards, title, styles, colors, accent, lang, deckId }: Props & { cards: Flashcard[]; title: string; deckId?: string }) {
  const [ratings, setRatings] = useState<Record<number, boolean>>({});
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [writing, setWriting] = useState(false);
  const lock = useRef(false);
  const copy = featureCopy[lang];
  useEffect(() => {
    if (!deckId) return;
    let active = true;
    cardReviews(deckId).then(rows => {
      if (!active) return;
      const latest: Record<number, boolean> = {};
      for (const row of rows) {
        const { index, remembered } = JSON.parse(row.data);
        latest[index] = remembered;
      }
      setRatings(latest);
      setStatus("ready");
    }).catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [deckId, attempt]);

  async function grade(index: number, remembered: boolean) {
    if (!deckId || lock.current || status !== "ready") return;
    lock.current = true;
    setWriting(true);
    try {
      await recordEvent({ kind: "card.review", subject: deckId, data: { index, remembered } });
      setRatings(prev => ({ ...prev, [index]: remembered }));
      setRevealed(prev => ({ ...prev, [index]: false }));
    } catch { Alert.alert("IronWill", studyCopy[lang].writeError); }
    finally { lock.current = false; setWriting(false); }
  }
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const count = Object.values(revealed).filter(Boolean).length;
  return (
    <Card title={`${title} · ${count}/${cards.length}`} styles={styles}>
      {deckId && status === "ready" && <Text style={styles.text}>{copy.progress} · {Object.values(ratings).filter(Boolean).length}/{cards.length}</Text>}
      {deckId && status === "error" && <Button title={copy.retry} styles={styles} accent={accent} onPress={() => { setStatus("loading"); setAttempt(n => n + 1); }} />}
      {cards.map((card, i) => {
        const open = !!revealed[i];
        return (
          <View key={i}><Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
            onPress={() => setRevealed(prev => ({ ...prev, [i]: !prev[i] }))}
            style={[styles.flashcard, { borderColor: open ? accent : colors.border, backgroundColor: open ? colors.soft : colors.input }]}>
            <View style={styles.flashHead}>
              <Text style={[styles.flashBadge, { color: accent }]}>#{i + 1} {ratings[i] === undefined ? "" : ratings[i] ? "✓" : "↻"}</Text>
              <Text style={styles.small}>{open ? "▴" : "▾"}</Text>
            </View>
            <Text style={[styles.taskTitle, { color: open ? colors.softText : colors.text }]}>{card.q}</Text>
            {open && <View style={[styles.flashAnswer, { borderTopColor: colors.border }]}>
              <Text style={[styles.text, { color: colors.softText }]}>{card.a}</Text>
            </View>}
          </Pressable>
          {deckId && open && status === "ready" && <View style={styles.presetRow}>
            {[false, true].map(remembered => <Button key={String(remembered)} styles={styles} accent={accent}
              title={remembered ? copy.remembered : copy.again} disabled={writing} onPress={() => grade(i, remembered)} />)}
          </View>}</View>
        );
      })}
    </Card>
  );
}

export function StudyTab({ lang, styles, colors, accent }: Props) {
  const copy = studyCopy[lang];
  const shared = { styles, accent };
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ cards: Flashcard[]; suggestion: string; generation: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [decks, setDecks] = useState<SavedDeck[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [damaged, setDamaged] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const deck = decks.find(item => item.id === selected);
  const [action, setAction] = useState<"save" | "rename" | "delete" | null>(null);
  const [name, setName] = useState("");
  const [writing, setWriting] = useState(false);
  const lock = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadDecks().then(result => {
      if (!active) return;
      setDecks(result.decks);
      setDamaged(result.unreadable);
      setStatus("ready");
    }, () => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [attempt]);

  function edit(next: typeof action, value = "") {
    setName(value);
    setFailed(false);
    setAction(next);
  }

  async function submit() {
    if (lock.current || status !== "ready" || !action) return;
    lock.current = true;
    setWriting(true);
    setFailed(false);
    try {
      if (action === "save" && draft && !saved) {
        const created = await saveDeck(name, draft.cards);
        setDecks(prev => [created, ...prev]);
        setSaved(true);
      } else if (action === "rename" && deck) {
        const renamed = await renameDeck(deck.id, name);
        setDecks(prev => prev.map(item => item.id === renamed.id ? renamed : item));
      } else if (action === "delete" && deck) {
        await deleteDeck(deck.id);
        setDecks(prev => prev.filter(item => item.id !== deck.id));
        setSelected(null);
      }
      edit(null);
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setWriting(false);
    }
  }

  const editor = action && (
    <View style={{ gap: 8 }}>
      {action === "delete" ? <Text style={styles.text}>{copy.confirm} «{deck?.title}»</Text> : <>
        <Text style={styles.text}>{copy.name}</Text>
        <TextInput accessibilityLabel={copy.name} value={name} onChangeText={setName} editable={!writing}
          maxLength={120} style={styles.input} onSubmitEditing={() => { if (name.trim()) void submit(); }} />
      </>}
      {failed && <Text accessibilityRole="alert" style={styles.text}>{copy.writeError}</Text>}
      <Button {...shared} title={writing ? copy.working : action === "delete" ? copy.remove : copy.save}
        disabled={writing || (action !== "delete" && !name.trim())} onPress={submit} />
      <Button {...shared} title={copy.cancel} disabled={writing} onPress={() => edit(null)} />
    </View>
  );

  if (deck) return <>
    <Card title={deck.title} styles={styles}>
      <Button {...shared} disabled={writing} title={copy.back} onPress={() => { edit(null); setSelected(null); }} />
      {action ? editor : <>
        <Button {...shared} title={copy.rename} onPress={() => edit("rename", deck.title)} />
        <Button {...shared} title={copy.remove} onPress={() => edit("delete")} />
      </>}
    </Card>
    <Review lang={lang} deckId={deck.id} key={deck.id} {...shared} colors={colors} cards={deck.cards} title={copy.cards} />
  </>;

  return <>
    <Card title={tr(lang, "studyTitle")} styles={styles}>
      <TextInput value={text} onChangeText={setText} multiline placeholder={tr(lang, "studyPlaceholder")}
        placeholderTextColor={colors.muted} style={[styles.input, { height: 140, textAlignVertical: "top",
          color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} />
      <Button {...shared} title={busy ? tr(lang, "aiCards") : tr(lang, "flashcards")}
        disabled={busy || !!action || !text.trim()} onPress={async () => {
          setBusy(true);
          try {
            const r = await ai("study", { text: text.slice(0, 12000), language: lang });
            if (!validCards(r?.cards)) throw new Error(tr(lang, "aiError"));
            setDraft(prev => ({ cards: r.cards, suggestion: text.trim().split(/\r?\n/)[0].slice(0, 60),
              generation: (prev?.generation ?? 0) + 1 }));
            setSaved(false);
          } catch (error) {
            Alert.alert("AI", error instanceof Error ? error.message : tr(lang, "aiError"));
          } finally { setBusy(false); }
        }} />
    </Card>
    {draft && <>
      {action === "save" ? <Card styles={styles} title={copy.saveDeck}>{editor}</Card> :
        <Button {...shared} disabled={busy || saved || status !== "ready"} title={saved ? copy.saved : copy.saveDeck}
          onPress={() => edit("save", draft.suggestion)} />}
      <Review lang={lang} key={draft.generation} {...shared} colors={colors} cards={draft.cards} title={copy.cards} />
    </>}
    <Card title={copy.library} styles={styles}>
      {status === "loading" && <Text style={styles.small}>{copy.loading}</Text>}
      {status === "error" && <>
        <Text accessibilityRole="alert" style={styles.text}>{copy.readError}</Text>
        <Button {...shared} title={copy.retry} onPress={() => { setStatus("loading"); setAttempt(prev => prev + 1); }} />
      </>}
      {damaged && <Text style={styles.text}>{copy.damaged}</Text>}
      {status === "ready" && !damaged && !decks.length && <Text style={styles.small}>{copy.empty}</Text>}
      {decks.map(item => <Pressable key={item.id} accessibilityRole="button" disabled={!!action || busy}
        onPress={() => setSelected(item.id)} style={[styles.flashcard, { borderColor: colors.border, backgroundColor: colors.input }]}>
        <Text style={styles.taskTitle}>{item.title} ›</Text>
        <Text style={styles.small}>{copy.count} · {item.cards.length}    {copy.created} · {new Date(item.createdAt).toLocaleDateString(lang)}</Text>
      </Pressable>)}
    </Card>
  </>;
}
