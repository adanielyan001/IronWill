export type FocusSession = { minutes: 25 | 50; endsAt: number };

export function completeExpiredFocus<T extends { focusSession?: FocusSession; focusMinutes?: number; focusSessions?: number; xp: number }>(
  state: T, now: number
): T {
  const session = state.focusSession;
  if (!session || now < session.endsAt) return state;
  return { ...state, focusSession: undefined, focusMinutes: (state.focusMinutes ?? 0) + session.minutes,
    focusSessions: (state.focusSessions ?? 0) + 1, xp: state.xp + 20 };
}
