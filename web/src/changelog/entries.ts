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
    version: "0.22.0",
    date: "2027-01-02",
    en: `**A page for the endpoints of a repository**

- **By path.** The new "Endpoints" tab shows the paths as a tree, with a mark for each method: a circle where tables can be read,
  a square where they can be written. Choose a mark to see the way through the code to each table.
- **By table.** The other picture shows which parts of the API lead to each table. A table's panel on the "Tables" tab links to it.
- **A way is what the code allows.** No condition is looked at, so a request may not take it. Hollow marks are only possible. A
  table passed to a shared helper as an argument is not followed yet, so a way to it can be missing.
- **Ktor.** Endpoints that code puts together with \`routing\`, \`route\` and \`get<Resource>\` are found now, also across
  functions and files.
- **Tables under a second name.** With Exposed, statements on a \`typealias\` of a table now count for that table.

Projects need to be indexed again to get the ways, the endpoints of Ktor and the links of second names.`,
    pl: `**Strona z endpointami repozytorium**

- **Według ścieżki.** Nowa zakładka „Endpointy” pokazuje ścieżki jako drzewo, ze znakiem dla każdej metody: koło tam, gdzie
  można odczytać tabele, kwadrat tam, gdzie można je zapisać. Wybierz znak, aby zobaczyć drogę przez kod do każdej tabeli.
- **Według tabeli.** Drugi obraz pokazuje, które części API prowadzą do każdej tabeli. Prowadzi do niego także panel tabeli
  w zakładce „Tabele”.
- **Droga to coś, na co pozwala kod.** Warunki nie są sprawdzane, więc żądanie może nią nie pójść. Znaki puste w środku są tylko
  możliwe. Tabela przekazana jako argument do wspólnej funkcji nie jest jeszcze śledzona, więc drogi do niej może brakować.
- **Ktor.** Endpointy składane w kodzie przez \`routing\`, \`route\` i \`get<Resource>\` są teraz znajdowane, także między funkcjami
  i plikami.
- **Tabele pod drugą nazwą.** W Exposed instrukcje na \`typealias\` tabeli liczą się teraz dla tej tabeli.

Aby dostać drogi, endpointy Ktora i linki drugich nazw, projekty trzeba zindeksować ponownie.`,
  },
  {
    version: "0.21.0",
    date: "2027-01-01",
    en: `**A page for the tables of a repository**

- **Who uses them.** The new "Tables" tab shows which package reads and which writes each table. Marks off the grey cells are
  uses from outside the package that declares the table. Choose a table to see the files and declarations behind them.
- **How they relate.** The second picture shows which table refers to which.
- **Certain or possible.** A filled mark has at least one certain use. A hollow one has only candidates, and so has a dashed line.
- **SQL in Kotlin code with Exposed.** SQL kept in constants and functions now leads to the tables it names. It is certain where
  Exposed is seen to run it, and a candidate elsewhere. No SQL is stored, only the names of tables.

Projects need to be indexed again to get the links from SQL. Without that the page shows what the last index found.`,
    pl: `**Strona z tabelami repozytorium**

- **Kto ich używa.** Nowa zakładka „Tabele” pokazuje, który pakiet czyta, a który zapisuje każdą tabelę. Znaki poza szarymi
  polami to użycia spoza pakietu, który deklaruje tabelę. Wybierz tabelę, aby zobaczyć pliki i deklaracje, które za nimi stoją.
- **Jak się łączą.** Drugi obraz pokazuje, która tabela odwołuje się do której.
- **Pewne albo możliwe.** Pełny znak ma co najmniej jedno pewne użycie. Pusty w środku ma tylko kandydatów, tak samo jak linia
  przerywana.
- **SQL w kodzie Kotlina z Exposed.** SQL trzymany w stałych i funkcjach prowadzi teraz do tabel, które wymienia. Link jest
  pewny tam, gdzie widać, że Exposed go wykonuje, a w innych miejscach jest kandydatem. SQL nie jest zapisywany, tylko nazwy
  tabel.

Aby dostać linki z SQL, projekty trzeba zindeksować ponownie. Bez tego strona pokazuje to, co znalazł ostatni indeks.`,
  },
  {
    version: "0.20.0",
    date: "2027-01-01",
    en: `**Whole paths of endpoints, and more of Panache**

- **Paths written with constants.** An endpoint such as \`@RequestMapping(Paths.ORDERS)\` shows its whole path instead of \`…\`,
  in Java and Kotlin, also where the constant stands in another file. Only the path is kept, no other constant.
- **Panache imported as a whole.** Its types are known under \`import io.quarkus.hibernate.orm.panache.*\`, so more links are
  certain. In Kotlin, a bare \`find(..)\` in the companion of an entity leads to the table.
- **\`findByIdOrNull\`** on a repository of Spring Data counts as reading the table.
- **References to methods of a repository,** such as \`repository::save\`, lead to the table too.

Projects need to be indexed again to get this. **The address of an endpoint holds its path, so it changes once where the path
was not read before:** a saved link to it stops working, and a comparison with an older revision shows it as removed and added.
Its history stays.`,
    pl: `**Pełne ścieżki endpointów i więcej z Panache**

- **Ścieżki zapisane stałymi.** Endpoint taki jak \`@RequestMapping(Paths.ORDERS)\` pokazuje całą ścieżkę zamiast \`…\`, w Javie
  i Kotlinie, także wtedy, gdy stała jest w innym pliku. Zapamiętywana jest tylko ścieżka, żadna inna stała.
- **Panache importowane w całości.** Jego typy są znane przy \`import io.quarkus.hibernate.orm.panache.*\`, więc więcej linków
  jest pewnych. W Kotlinie samo \`find(..)\` w obiekcie towarzyszącym encji prowadzi do tabeli.
- **\`findByIdOrNull\`** na repozytorium Spring Data liczy się jako odczyt tabeli.
- **Referencje do metod repozytorium,** na przykład \`repository::save\`, także prowadzą do tabeli.

Projekty trzeba zindeksować ponownie. **Adres endpointu zawiera jego ścieżkę, więc zmieni się jednorazowo tam, gdzie ścieżka
nie była wcześniej odczytana:** zapisany link do niego przestanie działać, a porównanie ze starszą rewizją pokaże go jako
usunięty i dodany. Jego historia pozostaje.`,
  },
  {
    version: "0.19.0",
    date: "2027-01-01",
    en: `**Fewer gaps in which code reads and writes a table**

- **\`EntityManager\` of Jakarta Persistence.** \`find\`, \`getReference\`, \`refresh\`, \`persist\`, \`merge\` and \`remove\` lead to
  the table of the entity.
- **Queries held in constants.** A query that is a constant of the same file, or is put together from such constants, is
  read like one written in the call. Only the names of tables are kept, never the text.
- **Kotlin repositories.** A call of \`save(x)\` leads to the table also where an unrelated interface declares \`save\`, and a
  bare \`find(..)\` inside a repository of Panache does too. So do calls on the name of an entity, such as
  \`Hero.findById(1)\`.
- **More links between Kotlin code.** A function that a class inherits from a library and calls without a receiver now leads
  to that class, instead of being listed as unresolved.

Aleph leaves out what it is not sure of, or marks it as a candidate. Projects need to be indexed again to get the new links.`,
    pl: `**Mniej luk w tym, który kod czyta i zapisuje tabelę**

- **\`EntityManager\` z Jakarta Persistence.** \`find\`, \`getReference\`, \`refresh\`, \`persist\`, \`merge\` i \`remove\` prowadzą
  do tabeli encji.
- **Zapytania trzymane w stałych.** Zapytanie, które jest stałą z tego samego pliku albo jest z takich stałych złożone, jest
  czytane tak samo jak zapisane w wywołaniu. Zapamiętywane są tylko nazwy tabel, nigdy sam tekst.
- **Repozytoria w Kotlinie.** Wywołanie \`save(x)\` prowadzi do tabeli także wtedy, gdy \`save\` deklaruje niezwiązany
  interfejs, podobnie jak samo \`find(..)\` wewnątrz repozytorium Panache. Tak samo wywołania na nazwie encji, na przykład
  \`Hero.findById(1)\`.
- **Więcej linków w kodzie Kotlina.** Funkcja, którą klasa dziedziczy z biblioteki i wywołuje bez odbiorcy, prowadzi teraz do
  tej klasy, zamiast trafiać do nierozwiązanych nazw.

Aleph pomija to, czego nie jest pewien, albo oznacza to jako kandydata. Projekty trzeba zindeksować ponownie, żeby pojawiły się
nowe linki.`,
  },
  {
    version: "0.18.0",
    date: "2026-12-31",
    en: `**Which code reads and writes a table**

- **Queries written as text.** Aleph reads the SQL and JPQL that code hands to Jakarta Persistence, Spring and JDBC, and links
  the function to the tables that the query reads and writes. Only the names of tables are kept, never the query.
- **Repositories of Spring Data.** Code that calls \`save(x)\` or \`findAll()\` leads to the table, and so does a method whose
  name is the query, such as \`findByName\`.
- **Panache of Quarkus.** The same for its repositories and entities, such as \`find("status = ?1")\` and
  \`hero.persist()\`.
- **Tables that no class declares** are listed with the unresolved names of the function whose query names them.

Aleph leaves out what it is not sure of, or marks it as a candidate. More is left out in Kotlin than in Java. Projects need to be
indexed again to get the new links.`,
    pl: `**Który kod czyta i zapisuje tabelę**

- **Zapytania pisane jako tekst.** Aleph czyta SQL i JPQL, które kod przekazuje do Jakarta Persistence, Springa i JDBC,
  i łączy funkcję z tabelami, które zapytanie czyta i zapisuje. Zapamiętywane są tylko nazwy tabel, nigdy samo zapytanie.
- **Repozytoria Spring Data.** Kod, który wywołuje \`save(x)\` lub \`findAll()\`, prowadzi do tabeli, podobnie jak metoda,
  której nazwa jest zapytaniem, na przykład \`findByName\`.
- **Panache z Quarkusa.** To samo dla jego repozytoriów i encji, na przykład \`find("status = ?1")\`
  i \`hero.persist()\`.
- **Tabele, których nie deklaruje żadna klasa,** są wymienione wśród nierozwiązanych nazw funkcji, której zapytanie je
  wymienia.

Aleph pomija to, czego nie jest pewien, albo oznacza to jako kandydata. W Kotlinie pomija więcej niż w Javie. Projekty trzeba
zindeksować ponownie, żeby pojawiły się nowe linki.`,
  },
  {
    version: "0.17.0",
    date: "2026-12-31",
    en: `**Tables of a database, and the code that uses them**

- **Tables are elements of their own,** with their name in the database, inside the class or object that declares them.
  Each has a page and a history. Covered are Exposed in Kotlin, and the mapped classes of Jakarta Persistence (JPA) in Java
  and Kotlin.
- **See what joins the tables.** A column or a field that refers to another table leads to it.
- **See which functions read and write a table of Exposed.** The page of the table lists them under “Used by”. For Jakarta
  Persistence this is still to come.

Projects need to be indexed again to get the tables and the new links.`,
    pl: `**Tabele bazy danych i kod, który ich używa**

- **Tabele są osobnymi elementami,** ze swoją nazwą w bazie danych, wewnątrz klasy lub obiektu, który je deklaruje. Każda
  ma swoją stronę i historię. Obsługiwane są Exposed w Kotlinie oraz mapowane klasy Jakarta Persistence (JPA) w Javie
  i Kotlinie.
- **Widać, co łączy tabele.** Kolumna lub pole, które odwołuje się do innej tabeli, prowadzi do niej.
- **Widać, które funkcje czytają i zapisują tabelę Exposed.** Strona tabeli wymienia je pod „Używane przez”. Dla Jakarta
  Persistence dopiero to powstanie.

Projekty trzeba zindeksować ponownie, żeby pojawiły się tabele i nowe linki.`,
  },
  {
    version: "0.16.0",
    date: "2026-12-31",
    en: `**Endpoints and injection of Spring and Jakarta**

- **Endpoints are elements of their own,** such as \`GET /orders/{id}\`, inside the method that handles them, in Java and
  Kotlin. Each has a page and a history. Quarkus is covered through Jakarta REST.
- **Ask what an endpoint leads to.** The query editor has a new example: Spring endpoints that lead to a function in at most
  three calls.
- **See what is injected into which code.** A field, a constructor or a method that is given an object leads to the class or
  method that provides it. Where several can provide it, each is shown as possible.
- **The first line of a commit message is found also below empty lines,** as in Git.

Projects need to be indexed again to get the endpoints and the new links.`,
    pl: `**Endpointy i wstrzykiwanie w Springu i Jakarcie**

- **Endpointy są osobnymi elementami,** na przykład \`GET /orders/{id}\`, wewnątrz metody, która je obsługuje, w Javie
  i Kotlinie. Każdy ma swoją stronę i historię. Quarkus jest obsługiwany przez Jakarta REST.
- **Można zapytać, dokąd prowadzi endpoint.** W edytorze zapytań jest nowy przykład: endpointy Springa, które prowadzą do
  funkcji w najwyżej trzech wywołaniach.
- **Widać, co jest wstrzykiwane i do jakiego kodu.** Pole, konstruktor lub metoda, która dostaje obiekt, prowadzi do klasy
  lub metody, która go dostarcza. Jeśli może to zrobić kilka, każda jest pokazana jako możliwa.
- **Pierwsza linia opisu commita jest znajdowana także pod pustymi liniami,** tak jak w Gicie.

Projekty trzeba zindeksować ponownie, żeby pojawiły się endpointy i nowe linki.`,
  },
  {
    version: "0.15.0",
    date: "2026-12-30",
    en: `**Settings of Spring and Quarkus, and the code that reads them**

- **Settings files are read,** in YAML and as \`.properties\`: \`application\` with its profiles, \`bootstrap\` and
  \`microprofile-config\`. Each file and key has its own page. Only the names are kept, never the values.
- **See which code reads a setting,** in Java and Kotlin: a setting lists its readers, and a class the settings it uses. A
  setting that code names and no file defines is listed as unresolved.
- **More types of common frameworks are recognised.** Annotations and types of Spring, Quarkus, Jakarta, Lombok, JUnit,
  Mockito and AssertJ are found also where a file imports several of their packages whole.

Projects need to be indexed again to get the settings and the new links. The first time, Aleph reads the whole history
again, so it takes longer than usual.`,
    pl: `**Ustawienia Springa i Quarkusa oraz kod, który je czyta**

- **Aleph czyta pliki ustawień,** w YAML i jako \`.properties\`: \`application\` z profilami, \`bootstrap\` i
  \`microprofile-config\`. Każdy plik i klucz ma swoją stronę. Zapisywane są tylko nazwy, nigdy wartości.
- **Widać, który kod czyta dane ustawienie,** w Javie i Kotlinie: ustawienie pokazuje, kto je czyta, a klasa – z jakich
  ustawień korzysta. Ustawienie, które kod wymienia, a którego nie ma w żadnym pliku, trafia na listę nierozwiązanych.
- **Aleph rozpoznaje więcej typów popularnych frameworków.** Adnotacje i typy ze Springa, Quarkusa, Jakarty, Lomboka,
  JUnit, Mockito i AssertJ znajduje także tam, gdzie plik importuje kilka ich pakietów w całości.

Projekty trzeba zindeksować ponownie, żeby pojawiły się ustawienia i nowe linki. Za pierwszym razem Aleph czyta od nowa
całą historię, więc trwa to dłużej niż zwykle.`,
  },
  {
    version: "0.14.0",
    date: "2026-12-30",
    en: `**Lombok, a period of history, and one switch for libraries**

- **Java code that uses Lombok is followed.** Getters, setters, builders and constructors that Lombok writes lead to their
  field or class, so \`Order.builder().total(5).build().getTotal()\` is followed to its end.
- **Choose the period of history.** The numbers of changes, hotspots, files that change together and the lists of commits
  can count the last 30 or 90 days, 6 or 12 months, or the days between two dates.
- **One switch for libraries** on the graph, in queries, in the element list and on an element's page. "Depends on" starts
  with your own code and says how many libraries it leaves out.

Java and Kotlin projects need to be indexed again to get the new links.`,
    pl: `**Lombok, okres historii i jeden przełącznik bibliotek**

- **Aleph rozumie kod w Javie, który korzysta z Lomboka.** Gettery, settery, buildery i konstruktory tworzone przez Lomboka
  prowadzą do swojego pola lub klasy, więc Aleph przechodzi całe \`Order.builder().total(5).build().getTotal()\`.
- **Można wybrać okres historii.** Liczby zmian, punkty zapalne, pliki zmieniane razem i listy commitów mogą obejmować
  ostatnie 30 lub 90 dni, 6 lub 12 miesięcy albo dni między dwiema datami.
- **Jeden przełącznik bibliotek** na grafie, w zapytaniach, na liście elementów i na stronie elementu. „Zależy od” zaczyna
  od własnego kodu i podaje, ile bibliotek pominięto.

Projekty w Javie i Kotlinie trzeba zindeksować ponownie, żeby pojawiły się nowe linki.`,
  },
  {
    version: "0.13.0",
    date: "2026-12-29",
    en: `**Aleph reads Java, also side by side with Kotlin**

- **Java projects can be indexed.** Aleph reads classes, interfaces, records, enums, annotations, methods and fields,
  and takes modules from Maven as well as from Gradle.
- **Names in Java become dependencies**: calls, created objects, fields read and written, types, annotations and more.
  Values are followed through lists, maps, streams and lambdas, as in \`orders.forEach(o -> o.ship())\`.
- **Java and Kotlin are linked both ways.** A getter called from Java leads to the Kotlin property, and
  \`order.total\` in Kotlin leads to \`getTotal()\` in Java.
- **Certain means certain.** Where several declarations could be meant, Aleph lists them as possible instead of picking one.
  Code that Lombok and similar tools generate is not read yet, so such a call leads to the type at most.
- **Kotlin is read more precisely**: extension functions declared inside a function are found, and so are the key and value
  of a \`Map<*, *>\`.

Projects need to be indexed again to get the new links. The first new index reads the whole history once more, so it takes
longer than usual.`,
    pl: `**Aleph czyta Javę, także obok Kotlina**

- **Można indeksować projekty w Javie.** Aleph czyta klasy, interfejsy, rekordy, enumy, adnotacje, metody i pola,
  a moduły bierze z Mavena tak samo jak z Gradle'a.
- **Nazwy w Javie stają się zależnościami**: wywołania, tworzone obiekty, odczyty i zapisy pól, typy, adnotacje i inne.
  Aleph podąża za wartościami przez listy, mapy, strumienie i lambdy, jak w \`orders.forEach(o -> o.ship())\`.
- **Java i Kotlin są połączone w obie strony.** Getter wywołany w Javie prowadzi do właściwości w Kotlinie,
  a \`order.total\` w Kotlinie prowadzi do \`getTotal()\` w Javie.
- **Pewne znaczy pewne.** Gdy może chodzić o kilka deklaracji, Aleph pokazuje je jako możliwe, zamiast wybierać jedną.
  Kodu generowanego przez Lomboka i podobne narzędzia jeszcze nie czyta, więc takie wywołanie prowadzi najwyżej do typu.
- **Kotlin jest czytany dokładniej**: Aleph znajduje funkcje rozszerzające zadeklarowane wewnątrz innej funkcji oraz klucz
  i wartość \`Map<*, *>\`.

Projekty trzeba zindeksować ponownie, żeby pojawiły się nowe linki. Pierwsze nowe indeksowanie czyta jeszcze raz całą
historię, więc trwa dłużej niż zwykle.`,
  },
  {
    version: "0.12.0",
    date: "2026-12-29",
    en: `**See who uses the fields and methods of your TypeScript types**

- **Written types are followed.** Where the code says \`order: Order\`, \`order.total\` now leads to the field \`total\` of
  \`Order\`, also when the type comes from another file or the value is taken apart, as the props of a component are.
- **What cannot be named for sure is not guessed.** For a type without fields of its own in Aleph, such as one taken from
  a generated API schema, the link leads to the type. For a type of a library it names the library's type.
- **More is counted as unresolved in TypeScript.** Aleph now also tells of fields it sees being read and cannot follow,
  where it used to leave them out without a word.
- **Queries that follow calls or uses between modules, types and functions are faster**, at best almost
  three times.

Projects with TypeScript need to be indexed again to get the new links.`,
    pl: `**Zobacz, kto używa pól i metod twoich typów w TypeScripcie**

- **Aleph podąża za zapisanymi typami.** Gdy w kodzie jest \`order: Order\`, \`order.total\` prowadzi teraz do pola
  \`total\` typu \`Order\`, także gdy typ pochodzi z innego pliku albo wartość jest rozłożona na części, jak propsy
  komponentu.
- **To, czego nie da się nazwać na pewno, nie jest zgadywane.** Gdy Aleph nie zna pól typu, na przykład wziętego
  z wygenerowanego schematu API, link prowadzi do samego typu. Przy typie z biblioteki wskazuje typ tej biblioteki.
- **W TypeScripcie więcej odwołań jest nierozwiązanych.** Aleph mówi teraz także o polach, których odczyt widzi, a za
  którymi nie potrafi podążyć. Wcześniej pomijał je bez słowa.
- **Zapytania o wywołania i użycia między modułami, typami i funkcjami są szybsze**, w najlepszym razie prawie trzy razy.

Projekty z TypeScriptem trzeba zindeksować ponownie, żeby pojawiły się nowe linki.`,
  },
  {
    version: "0.11.0",
    date: "2026-12-29",
    en: `**Go from any name to its page, and from there to the source**

- **Names are links.** Wherever Aleph names a class, a function or a file it knows, a thin line under the name says that
  you can open it. A click shows the details beside what you are reading; a middle click, or Cmd or Ctrl with a click,
  opens the page of the element in a new tab.
- **Every element and file has a page of its own**, with its measures, what it depends on, what uses it and how it
  changed. Press Open page in the panel.
- **The address of a page lasts.** Copy link gives one that finds the same element after the project is indexed again.
  It stops working when the element is renamed or moved, and then the page says so.
- **Look at the code where it lives.** The icon beside a file, a place in the code or a commit opens it in your source
  control, at the commit that was indexed: GitHub, GitLab, Bitbucket, Gitea or Forgejo. Aleph keeps no source code.
- **The address comes from the project itself.** An administrator can correct it or switch the links off.
- **The places behind a dependency load faster** when the database knows little about a project yet, for example after
  it was restored.

Projects indexed before need to be indexed again, or be given their address, to get links to the source.`,
    pl: `**Przejdź od każdej nazwy do jej strony, a stamtąd do źródła**

- **Nazwy są linkami.** Wszędzie, gdzie Aleph wymienia klasę, funkcję albo plik, który zna, cienka linia pod nazwą mówi,
  że można ją otworzyć. Kliknięcie pokazuje szczegóły obok tego, co czytasz, a środkowy przycisk albo kliknięcie z Cmd
  lub Ctrl otwiera stronę elementu w nowej karcie.
- **Każdy element i plik ma własną stronę**: miary, od czego zależy, co go używa i jak się zmieniał. Naciśnij
  Otwórz stronę w panelu.
- **Adres strony jest trwały.** Kopiuj link daje adres, który znajdzie ten sam element po ponownym zindeksowaniu
  projektu. Przestaje działać, gdy element zmieni nazwę albo miejsce, i wtedy strona o tym mówi.
- **Zobacz kod tam, gdzie jest.** Ikona obok pliku, miejsca w kodzie albo commita otwiera go w systemie kontroli wersji,
  w zindeksowanym commicie: GitHub, GitLab, Bitbucket, Gitea albo Forgejo. Aleph nie przechowuje kodu źródłowego.
- **Adres pochodzi z samego projektu.** Administrator/ka może go poprawić albo wyłączyć linki.
- **Miejsca stojące za zależnością wczytują się szybciej**, gdy baza danych wie o projekcie jeszcze niewiele, na
  przykład po odtworzeniu z kopii.

Projekty zindeksowane wcześniej trzeba zindeksować ponownie albo podać ich adres, żeby pojawiły się linki do źródła.`,
  },
  {
    version: "0.10.0",
    date: "2026-12-28",
    en: `**See which files belong together, whatever package they are in**

- **Press Groups on the graph page.** Every file is a square, and the files that use each other most stand together. The
  colour is the package, so you see at once where a group and a package match and where they do not.
- **Look at it both ways.** Group by coupling to see what the code holds together, or by package to see which groups a
  package is made of. Choose fewer, larger groups or more, smaller ones.
- **A group is named by what its files have in common**, such as "days off, budgets", or by its most central file.
- **It says how sure it is.** A group is what most of 30 runs agree on. A hollow square is a file that is not steady in
  its group, and what forms no steady group is set apart.
- **Point at a file** to see what it is closest to, press it for its details, or press a package to colour it. A
  table lists the groups with their packages.
- **Tests, generated files and libraries are left out.** Projects indexed before need to be indexed again.`,
    pl: `**Zobacz, które pliki należą do siebie, niezależnie od pakietu**

- **Naciśnij Grupy na stronie grafu.** Każdy plik to kwadrat, a pliki, które najczęściej używają się nawzajem, stoją
  razem. Kolor oznacza pakiet, więc od razu widać, gdzie grupa i pakiet się pokrywają, a gdzie nie.
- **Patrz na to z obu stron.** Grupuj według powiązań, żeby zobaczyć, co trzyma się razem w kodzie, albo według pakietu,
  żeby zobaczyć, z jakich grup składa się pakiet. Wybierz mniej większych grup albo więcej mniejszych.
- **Nazwa grupy pochodzi od tego, co wspólne w nazwach jej plików**, na przykład „days off, budgets”, albo od pliku,
  który stoi w jej środku.
- **Widać, na ile to pewne.** Grupa to to, co do czego zgadza się większość z 30 przebiegów. Pusty kwadrat to plik
  niepewny w swojej grupie, a to, co nie tworzy pewnej grupy, stoi osobno.
- **Wskaż plik**, żeby zobaczyć, z czym jest najbliżej, naciśnij go, żeby poznać szczegóły, albo naciśnij pakiet, żeby
  go pokolorować. Tabela wymienia grupy i ich pakiety.
- **Testy, pliki wygenerowane i biblioteki są pominięte.** Projekty zindeksowane wcześniej trzeba zindeksować ponownie.`,
  },
  {
    version: "0.9.0",
    date: "2026-12-28",
    en: `**Ask questions of the code in a query language**

- **Press Query on the graph or on the elements,** write what you look for, and what it finds is drawn or listed. The
  language is a small part of Cypher: \`MATCH (a:type)-[:depends]->(b:type), (b)-[:depends]->(a) RETURN a, b\` finds the
  types that depend on each other both ways.
- **What a query can ask:** what an element is, what is measured of it (complexity, changes, how many use it), what it
  depends on and through how many steps, and what is missing, such as functions that nothing was found to call.
- **The editor helps.** It suggests words, marks a mistake where it stands and says what is wrong. The examples are a
  good start.
- **The graph and the list lead to each other** with the same query, and the address holds it, so you can send it on.
- **What an answer leaves out, it says**: test code and libraries, which are off at first, what was not counted, and that
  a call not found is no proof that there is none. Dependencies that are only possible are not drawn until you switch
  them on or the query asks for them.
- **Everyone has their share of query time**: 10 seconds saved up, which fill again. Most queries take a few
  milliseconds.

There is no need to index your repositories again.`,
    pl: `**Zadawaj kodowi pytania w języku zapytań**

- **Naciśnij Zapytanie na grafie albo na liście elementów,** napisz, czego szukasz, a wynik zostanie narysowany albo
  wypisany. Język to mała część Cyphera: \`MATCH (a:type)-[:depends]->(b:type), (b)-[:depends]->(a) RETURN a, b\`
  znajduje typy, które zależą od siebie nawzajem.
- **O co można pytać:** czym element jest, co o nim zmierzono (złożoność, zmiany, ilu go używa), od czego zależy i przez
  ile kroków, a także czego brakuje, na przykład o funkcje, dla których nie znaleziono żadnego wywołania.
- **Edytor pomaga.** Podpowiada słowa, zaznacza błąd tam, gdzie jest, i mówi, na czym polega. Dobrze zacząć od
  przykładów.
- **Graf i lista prowadzą do siebie nawzajem** z tym samym zapytaniem, a adres je zawiera, więc można go wysłać dalej.
- **Co odpowiedź pomija, o tym mówi**: o kodzie testów i bibliotekach, które na początku są wyłączone, o tym, czego nie
  policzono, i o tym, że nieznalezione wywołanie nie dowodzi, że go nie ma. Zależności tylko możliwe nie są rysowane,
  dopóki ich nie włączysz albo zapytanie o nie nie poprosi.
- **Każdy ma swój przydział czasu na zapytania**: 10 sekund zapasu, który się odnawia. Większość zapytań trwa kilka
  milisekund.

Nie trzeba ponownie indeksować repozytoriów.`,
  },
  {
    version: "0.8.0",
    date: "2026-12-28",
    en: `**Aleph reads TypeScript and JavaScript too**

- **The web app is on the map and the graph,** beside the server: \`.ts\`, \`.tsx\`, \`.js\`, \`.jsx\`, \`.mjs\` and the
  like. A \`package.json\` makes a module, and a folder is what a package is in Kotlin.
- **Everything else works on it as well**: how hard a function is to read, what is used most, hotspots, changes that reached
  many, and files that change together.
- **Dependencies in the words of the language**: what a file imports, which component renders which, which function is
  passed on as a handler, which type a parameter has. An import that goes through an \`index.ts\` leads to the place where
  the thing is written.
- **What Aleph cannot know, it says.** It does not work out the types of values, so a call such as \`order.total()\` counts
  as unresolved. Tests are full of these.

**Index your repositories again** to see it. The first time takes a minute or two longer, because every commit is read once
more.`,
    pl: `**Aleph czyta też TypeScript i JavaScript**

- **Aplikacja webowa jest na mapie i na grafie,** obok serwera: \`.ts\`, \`.tsx\`, \`.js\`, \`.jsx\`, \`.mjs\` i podobne.
  Plik \`package.json\` tworzy moduł, a folder jest tym, czym w Kotlinie pakiet.
- **Cała reszta też na nich działa**: jak trudno czyta się funkcję, co jest najczęściej używane, punkty zapalne, zmiany,
  które dotknęły wielu, i pliki zmieniane razem.
- **Zależności w słowach języka**: co importuje plik, który komponent wyświetla który, którą funkcję przekazano jako
  obsługę zdarzenia, jaki typ ma parametr. Import przechodzący przez \`index.ts\` prowadzi tam, gdzie rzecz jest napisana.
- **Czego Aleph nie wie, o tym mówi.** Nie ustala typów wartości, więc wywołanie takie jak \`order.total()\` liczy się jako
  nierozwiązane. W testach jest ich pełno.

**Zindeksuj repozytoria ponownie**, aby to zobaczyć. Za pierwszym razem potrwa to minutę lub dwie dłużej, bo każdy commit
zostanie przeczytany jeszcze raz.`,
  },
  {
    version: "0.7.0",
    date: "2026-12-28",
    en: `**Aleph draws a map of the code, and shows which changes reached many others**

- **A new page, Map.** Every file is a rectangle as large as its lines, inside its package and module. The colour says
  one thing at a time: recent changes that reached many, recent changes, complexity, or how many files use it. A double
  click goes into a package.
- **Changes that reach many.** A change reaches the files that surely use the function or value it changed. A file that
  is changed often and disturbs at least 5 others each time stands out on the map.
- **What the changes of a file reached**, as a picture: its functions in the middle, the files they reached around them,
  and a line as thick as the number of changes. One look tells whether a single function carries it all or many do.
- **Marks on the graph.** Each box of the dependency graph can carry one of the same numbers.
- **Shared code that keeps changing**, a new list and a new question on the overview, with a column of its own. The panel
  of a file or type has the number too, and the commits say how many others they reached and through what.
- The users are those of today, not of the day of the change. Test code, imports and uses that are only possible do not
  count.

**Index your repositories again** to see what the changes reached. The rest of the map works at once.`,
    pl: `**Aleph rysuje mapę kodu i pokazuje, które zmiany dotknęły wielu innych**

- **Nowa strona, Mapa.** Każdy plik to prostokąt tak duży, jak wiele ma wierszy, wewnątrz swojego pakietu i modułu. Kolor
  mówi naraz o jednym: o ostatnich zmianach, które dotknęły wielu, o ostatnich zmianach, o złożoności albo o tym, ile
  plików go używa. Podwójne kliknięcie wchodzi do pakietu.
- **Zmiany, które dotykają wielu.** Zmiana dotyka plików, które na pewno używają zmienionej funkcji lub wartości. Plik,
  który zmienia się często i za każdym razem porusza co najmniej 5 innych, wyróżnia się na mapie.
- **Dokąd sięgnęły zmiany pliku**, na obrazku: w środku jego funkcje, wokół pliki, których dotknęły, a linia tym grubsza,
  im więcej zmian. Od razu widać, czy wszystko niesie jedna funkcja, czy wiele.
- **Znaczniki na grafie.** Każde pole grafu zależności może nosić jedną z tych samych liczb.
- **Wspólny kod, który ciągle się zmienia**, nowa lista i nowe pytanie w przeglądzie, z własną kolumną. Liczbę ma też
  panel pliku i typu, a przy commitach widać, ilu innych dotknęły i przez co.
- Użytkownicy są dzisiejsi, a nie z dnia zmiany. Nie liczą się kod testów, importy ani użycia tylko możliwe.

**Zindeksuj repozytoria ponownie**, żeby zobaczyć, dokąd sięgnęły zmiany. Reszta mapy działa od razu.`,
  },
  {
    version: "0.6.0",
    date: "2026-12-27",
    en: `**Aleph shows which files change together**

- **A new page, Change together.** It lists pairs of files that at least 5 commits changed together, for files of every
  type. Each pair shows how many commits they share, how much of the changes of each that is, and how much more often it
  is than by chance.
- **Hidden links** come first: files that keep changing together although Aleph found no dependency between them. Pairs
  with a file that Aleph cannot read in full have a list of their own, because there it cannot be told.
- **Every pair opens into its commits**, with the first line of each message.
- **The panel of a file** says what it changes together with.
- Pairs with tests, documents, translations and generated files are hidden at first, and one click shows them. Merges,
  commits of more than 50 files and changes of only comments, layout, imports or names are not counted.

**Index your repositories again** to see the pairs.`,
    pl: `**Aleph pokazuje, które pliki zmieniają się razem**

- **Nowa strona, Zmieniane razem.** Zawiera pary plików, które zmieniło razem co najmniej 5 commitów, dla plików każdego
  rodzaju. Przy każdej parze widać, ile commitów jest wspólnych, jaka to część zmian każdego z plików i ile razy
  częściej się to zdarza, niż wynikałoby z przypadku.
- **Ukryte powiązania** są na początku: pliki, które ciągle zmieniają się razem, choć Aleph nie znalazł między nimi
  zależności. Pary z plikiem, którego Aleph nie czyta w całości, mają osobną listę, bo tam nie da się tego stwierdzić.
- **Każda para rozwija się w listę commitów** z pierwszym wierszem opisu każdego z nich.
- **Panel pliku** mówi, z czym ten plik zmienia się razem.
- Pary z testami, dokumentami, tłumaczeniami i plikami generowanymi są na początku ukryte, a jedno kliknięcie je
  pokazuje. Nie liczą się scalenia, commity zmieniające ponad 50 plików ani zmiany samych komentarzy, układu, importów i
  nazw.

**Zindeksuj repozytoria ponownie**, żeby zobaczyć pary.`,
  },
  {
    version: "0.5.0",
    date: "2026-12-27",
    en: `**Aleph shows which code keeps changing**

- **How often each function changed.** The list of elements has two new columns: all changes, and recent changes, where a
  commit counts half after 90 days. Types, files, packages and modules have them too.
- **Hotspots**, a new list and a new question on the overview: functions that are hard to read and changed often of late.
  Both numbers are shown, and nothing is multiplied.
- **The commits behind the number.** The element panel has a part Changes, which opens into the commits, with the first
  line of each message. It also says how many of them were fixes, once there are enough to tell.
- **Functions are followed** when their file is renamed, their parameters change, or they get a new name or move with the
  same code.
- Creating a function is not counted, nor are merges and changes of only comments, layout, imports or names. Where the
  history does not show how something began, it is "not measured".

**Index your repositories again** to see the changes. The first index reads all commits anew and takes longer than the
next ones.`,
    pl: `**Aleph pokazuje, który kod ciągle się zmienia**

- **Jak często zmieniała się każda funkcja.** Lista elementów ma dwie nowe kolumny: wszystkie zmiany i ostatnie zmiany,
  w których commit po 90 dniach liczy się w połowie. Mają je też typy, pliki, pakiety i moduły.
- **Punkty zapalne**, nowa lista i nowe pytanie w przeglądzie: funkcje trudne do czytania i często ostatnio zmieniane.
  Widać obie liczby, a nic nie jest mnożone.
- **Commity stojące za liczbą.** Panel elementu ma część Zmiany, która rozwija się w listę commitów z pierwszym wierszem
  opisu każdego z nich. Podaje też, ile z nich było poprawkami, jeśli jest ich dość, żeby to ocenić.
- **Funkcje są śledzone**, gdy zmienia się nazwa pliku albo parametry i gdy dostają nową nazwę lub są przenoszone z tym
  samym kodem.
- Nie liczy się utworzenie funkcji, scalenia ani zmiany samych komentarzy, układu, importów i nazw. Gdy historia nie
  pokazuje, jak coś powstało, jest to „nie zmierzone”.

**Zindeksuj repozytoria ponownie**, żeby zobaczyć zmiany. Pierwsze indeksowanie czyta wszystkie commity od nowa i trwa
dłużej niż następne.`,
  },
  {
    version: "0.4.0",
    date: "2026-12-27",
    en: `**Aleph reads the history of your code**

- **Every commit behind the indexed one is read.** The overview has a new section, History, with the number of commits
  and of the files they changed. When the history is missing, it says why.
- **What the commits are for.** Features, fixes, reverts, refactorings and upkeep, told from the first line of the
  message. A commit whose message does not tell is shown as unknown.
- **What really changed.** A file with only another layout, other comments, other imports or renamed names is told from
  one whose code changed.
- **Renamed files are recognised**, and the overview says how many of today's files have a longer history than their path
  shows.
- The image is much smaller and no longer has an operating system around the program.

**Index your repositories again** to see their history. The first index reads all commits and takes longer than the next
ones. The names and emails of the authors are stored in the database, but not shown.`,
    pl: `**Aleph czyta historię Twojego kodu**

- **Czytany jest każdy commit, z którego wynika ten zindeksowany.** Przegląd ma nową część, Historia, z liczbą commitów
  i zmienionych w nich plików. Jeśli historii brakuje, jest podane dlaczego.
- **Czemu służą commity.** Funkcje, poprawki, wycofania, refaktoryzacje i utrzymanie, rozpoznane po pierwszym wierszu
  opisu. Commit, którego opis tego nie mówi, jest pokazany jako nieznany.
- **Co naprawdę się zmieniło.** Plik, w którym zmienił się tylko układ, komentarze, importy albo nazwy, jest odróżniony
  od pliku ze zmienionym kodem.
- **Zmiany nazw plików są rozpoznawane**, a przegląd mówi, ile dzisiejszych plików ma dłuższą historię, niż pokazuje ich
  ścieżka.
- Obraz jest znacznie mniejszy i nie zawiera już systemu operacyjnego wokół programu.

**Zindeksuj repozytoria ponownie**, żeby zobaczyć ich historię. Pierwsze indeksowanie czyta wszystkie commity i trwa
dłużej niż następne. Nazwiska i adresy e-mail autorów są zapisywane w bazie danych, ale nie są pokazywane.`,
  },
  {
    version: "0.3.0",
    date: "2026-12-27",
    en: `**Aleph measures your code**

- **How hard each function is to read.** The overview names the hardest one and shows how the scores are spread. The
  element panel lists line by line what adds to a score. The part written in lambdas, such as the handlers of routes, is
  always shown beside the whole.
- **What depends on what, in numbers.** Each element says how many others use it and how many it uses. Uses written only
  in test code are not counted. Possible uses are shown apart and never added.
- **Three ready lists** on the elements page: hardest to read, most depended on, reaches furthest.
- What a getter written on the line of its property uses now belongs to that property, and more calls are exact.

**Index your repositories again** to see how much depends on each element. What was indexed with 0.2.1 shows only the
scores, and what was indexed before that shows neither.`,
    pl: `**Aleph mierzy Twój kod**

- **Jak trudno czyta się każdą funkcję.** Przegląd wskazuje najtrudniejszą i pokazuje rozkład ocen. Panel elementu
  wymienia wiersz po wierszu, co składa się na ocenę. Część zapisana w lambdach, na przykład w obsłudze tras, jest zawsze
  pokazana obok całości.
- **Co od czego zależy, w liczbach.** Przy każdym elemencie widać, ile innych go używa i ilu używa on sam. Użycia zapisane
  tylko w kodzie testów nie są liczone. Możliwe użycia są pokazane osobno i nigdy nie są dodawane.
- **Trzy gotowe listy** na stronie elementów: najtrudniejsze w czytaniu, takie, od których zależy najwięcej, i sięgające
  najdalej.
- To, czego używa getter zapisany w wierszu swojej właściwości, należy teraz do tej właściwości, a więcej wywołań jest
  dokładnych.

**Zindeksuj repozytoria ponownie**, żeby zobaczyć, ile zależy od każdego elementu. To, co zindeksowano w wersji 0.2.1,
pokazuje tylko oceny, a to, co wcześniej, nie pokazuje żadnej z tych miar.`,
  },
  {
    version: "0.2.1",
    date: "2026-12-27",
    en: `**Aleph is sure of more**

- **Far more calls are exact**, above all in code built on Ktor, Exposed and Kotlin's coroutines. Aleph now knows what
  their common functions do. **Index your repositories again to see it.**
- Calls inside deep nests of blocks are found, and the right one of several functions of the same name more often.
- Files that could not be read are shown in a package named "(not read)".
- Large repositories open faster in some views, and stay readable when the database was restored from a backup.

What Aleph knows of a library is read from certain versions of it. With another version an exact dependency can be wrong
where the library has a member with the same name as one of yours.`,
    pl: `**Aleph jest pewny większej liczby zależności**

- **Znacznie więcej wywołań jest dokładnych**, przede wszystkim w kodzie opartym na Ktorze, Exposed i korutynach Kotlina.
  Aleph wie teraz, co robią ich najczęściej używane funkcje. **Zindeksuj repozytoria ponownie, żeby to zobaczyć.**
- Wywołania w głęboko zagnieżdżonych blokach są znajdowane, a spośród kilku funkcji o tej samej nazwie częściej wybierana
  jest właściwa.
- Pliki, których nie udało się odczytać, są pokazane w pakiecie „(not read)”.
- Duże repozytoria otwierają się w niektórych widokach szybciej i pozostają czytelne po odtworzeniu bazy z kopii.

To, co Aleph wie o bibliotece, pochodzi z określonych jej wersji. Przy innej wersji zależność oznaczona jako dokładna może
być błędna, jeśli biblioteka ma składową o tej samej nazwie co Twoja.`,
  },
  {
    version: "0.2.0",
    date: "2026-12-27",
    en: `**Aleph reads your code**

- **Add a repository** from the folder Aleph was given, and it is indexed right away. "Index now" reads it again. You can
  follow the job and cancel it, and a job that fails says what happened and what to do.
- **Kotlin comes first.** Aleph finds modules, packages, files, types, functions and values, and what depends on what:
  imports, inheritance, calls, type uses, reads and writes, annotations.
- **The graph** shows how modules, packages and files depend on each other. Double-click to look inside, select an element to
  see its connections, and open a connection to see the lines it is written on. Libraries and test code are left out at
  first; one click shows them.
- **Elements** lists what the code declares, the most used first, with what each one uses and what uses it.
- **Aleph says how sure it is.** A dependency is exact, known only by its container, or a candidate, and these are never
  added together. What could not be resolved or read is counted and shown.

Analysis reads the last commit of the checked-out branch. History, metrics such as complexity and coupling, and
knowledge maps are not available yet. Very large repositories have not been tried.

An exact dependency can still be wrong in rare cases: mainly where a class extends one from a library, or code runs inside
a function from a library, and that library has a member with the same name as a function of yours.`,
    pl: `**Aleph czyta Twój kod**

- **Dodaj repozytorium** z folderu, który Aleph dostał, a od razu zostanie zindeksowane. „Zindeksuj teraz” czyta je
  ponownie. Zadanie można śledzić i anulować, a jeśli się nie powiedzie, mówi, co się stało i co z tym zrobić.
- **Na początek Kotlin.** Aleph znajduje moduły, pakiety, pliki, typy, funkcje i wartości oraz to, co od czego zależy:
  importy, dziedziczenie, wywołania, użycia typów, odczyty i zapisy, adnotacje.
- **Graf** pokazuje, jak zależą od siebie moduły, pakiety i pliki. Kliknij dwukrotnie, żeby zajrzeć do środka, zaznacz
  element, żeby zobaczyć jego połączenia, i otwórz połączenie, żeby zobaczyć wiersze, w których jest zapisane. Biblioteki i
  kod testów są na początku pominięte; pokazuje je jedno kliknięcie.
- **Elementy** to lista tego, co kod deklaruje, od najczęściej używanych, wraz z tym, czego każdy element używa i co używa
  jego.
- **Aleph mówi, na ile jest pewny.** Zależność jest dokładna, znana tylko co do kontenera albo jest kandydatem i nigdy nie
  sumujemy ich razem. To, czego nie udało się rozwiązać lub odczytać, jest policzone i pokazane.

Analiza czyta ostatni commit bieżącej gałęzi. Historia, metryki takie jak złożoność i sprzężenie oraz mapy wiedzy nie są
jeszcze dostępne. Bardzo dużych repozytoriów jeszcze nie sprawdzaliśmy.

Zależność oznaczona jako dokładna może w rzadkich przypadkach być błędna: głównie wtedy, gdy klasa rozszerza klasę z
biblioteki albo kod działa wewnątrz funkcji z biblioteki, a ta biblioteka ma składową o tej samej nazwie co Twoja funkcja.`,
  },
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
