/** A moment (epoch milliseconds) as date and time, in the app's language and the device's time zone. */
export function formatDateTime(epochMillis: number, language: string | undefined): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(epochMillis);
}
