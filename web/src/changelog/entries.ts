// The user-facing changelog, newest first. Bodies are release CONTENT (markdown, EN and PL),
// not UI strings, so they live here rather than in locales/.
export type ChangelogEntry = {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  en: string;
  pl: string;
};

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    version: "0.1.0",
    date: "2026-12-27",
    en: `**The first version of Aleph**

- Sign in with your email and password.
- Find pages from the sidebar or the command search (⌘ K or Ctrl K).
- Use the app in English or Polish, in a light or dark theme.
- Change your own password. A new password signs you out on every device.
- Administrators can list, filter and sort accounts, create, edit and delete them, and reset another account's password.
  A generated password is shown once. Nobody can delete their own account, and the last active administrator cannot be
  demoted.

No repository can be analysed yet. Analysis is not available in this version.`,
    pl: `**Pierwsza wersja Aleph**

- Zaloguj się adresem e-mail i hasłem.
- Znajdź strony w panelu bocznym lub wyszukiwarką poleceń (⌘ K albo Ctrl K).
- Korzystaj z aplikacji po polsku lub po angielsku, w jasnym albo ciemnym motywie.
- Zmień swoje hasło. Nowe hasło wylogowuje Cię na wszystkich urządzeniach.
- Administratorzy/ki mogą przeglądać, filtrować i sortować konta, tworzyć je, edytować i usuwać oraz resetować hasło
  innego konta. Wygenerowane hasło widać tylko raz. Nie można usunąć własnego konta ani odebrać uprawnień ostatniemu
  aktywnemu kontu administracyjnemu.

Nie można jeszcze przeanalizować żadnego repozytorium. W tej wersji analiza nie jest dostępna.`,
  },
];
