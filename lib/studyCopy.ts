const en = {
  library: "Saved decks", empty: "No saved flashcards yet. Generate a deck and save it to study anytime.",
  cards: "Flashcards", count: "Cards", created: "Created", saveDeck: "Save deck", saved: "Deck saved",
  name: "Deck name", rename: "Rename", remove: "Delete", cancel: "Cancel", save: "Save",
  confirm: "Delete this deck?", back: "Back to saved decks", loading: "Loading decks…",
  retry: "Retry", readError: "Couldn’t load your decks.", writeError: "Couldn’t save your changes. Try again.",
  damaged: "Some saved decks couldn’t be opened.", working: "Saving changes…",
};
type Copy = typeof en;
const ru: Copy = {
  library: "Сохранённые колоды", empty: "Пока нет сохранённых карточек. Создайте и сохраните колоду, чтобы заниматься в любое время.",
  cards: "Карточки", count: "Карточек", created: "Дата создания", saveDeck: "Сохранить колоду", saved: "Колода сохранена",
  name: "Название колоды", rename: "Переименовать", remove: "Удалить", cancel: "Отмена", save: "Сохранить",
  confirm: "Удалить эту колоду?", back: "К списку колод", loading: "Загрузка колод…",
  retry: "Повторить", readError: "Не удалось загрузить колоды.", writeError: "Не удалось сохранить изменения. Попробуйте ещё раз.",
  damaged: "Некоторые колоды не удалось открыть.", working: "Сохранение изменений…",
};
const hy: Copy = {
  library: "Պահպանված հավաքածուներ", empty: "Դեռ պահպանված քարտեր չկան։ Ստեղծիր և պահպանիր հավաքածու՝ ցանկացած պահի սովորելու համար։",
  cards: "Ուսումնական քարտեր", count: "Քարտերի քանակ", created: "Ստեղծման ամսաթիվ", saveDeck: "Պահպանել հավաքածուն", saved: "Հավաքածուն պահպանված է",
  name: "Հավաքածուի անվանում", rename: "Վերանվանել", remove: "Ջնջել", cancel: "Չեղարկել", save: "Պահպանել",
  confirm: "Ջնջե՞լ այս հավաքածուն", back: "Վերադառնալ հավաքածուներին", loading: "Հավաքածուները բեռնվում են…",
  retry: "Կրկին փորձել", readError: "Չհաջողվեց բեռնել հավաքածուները։", writeError: "Չհաջողվեց պահպանել փոփոխությունները։ Կրկին փորձիր։",
  damaged: "Որոշ հավաքածուներ չհաջողվեց բացել։", working: "Փոփոխությունները պահպանվում են…",
};
export const studyCopy = { en, ru, hy };
