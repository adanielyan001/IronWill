export function parseDailyReminderTime(value: string) {
  const match = /^(?:[01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new Error("Enter a valid reminder time in HH:MM format.");
  }

  return {
    hour: Number(value.slice(0, 2)),
    minute: Number(match[1]),
  };
}
