/** The day of a moment alone, for a place that writes the time apart. */
export function formatDate(epochMillis: number, language: string | undefined): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(epochMillis);
}

/** The time of day of a moment alone. */
export function formatTime(epochMillis: number, language: string | undefined): string {
  return new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(epochMillis);
}

/** A moment (epoch milliseconds) as date and time, in the app's language and the device's time zone. */
export function formatDateTime(epochMillis: number, language: string | undefined): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(epochMillis);
}
