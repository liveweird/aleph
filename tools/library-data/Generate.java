import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

/**
 * Writes the parts of the Kotlin plugin's libraries.blood that are read from the jars of the
 * libraries, between their marker lines. The rules written by hand stay as they are.
 *
 * <pre>
 *   java Generate.java fetch PINS JARS                          downloads what is missing
 *   java Generate.java write PINS JARS DEFAULTS LIBRARIES       needs no network
 * </pre>
 */
public class Generate {
    /** The libraries whose packages and types are told, by the start of the package name. */
    static final List<String> ROOTS =
            List.of("io.ktor", "org.jetbrains.exposed", "kotlinx.coroutines", "kotlinx.serialization");

    /** The receivers whose members and extensions are listed, in the order they are written. */
    static final List<String> RECEIVERS = List.of(
            "io.ktor.server.routing.RoutingContext",
            "io.ktor.server.routing.Route",
            "io.ktor.server.routing.Routing",
            "io.ktor.server.routing.RoutingCall",
            "io.ktor.server.routing.RoutingRequest",
            "io.ktor.server.application.Application",
            "io.ktor.server.application.ApplicationCall",
            "io.ktor.server.testing.ApplicationTestBuilder",
            "io.ktor.client.HttpClient",
            "org.jetbrains.exposed.v1.r2dbc.R2dbcTransaction",
            "org.jetbrains.exposed.v1.r2dbc.Query",
            "kotlinx.coroutines.CoroutineScope",
            "io.ktor.http.Parameters",
            "io.ktor.server.config.ApplicationConfig",
            "io.ktor.server.application.ApplicationEnvironment",
            "io.ktor.server.request.ApplicationRequest",
            "org.jetbrains.exposed.v1.core.Table",
            "org.jetbrains.exposed.v1.core.dao.id.IdTable",
            "org.jetbrains.exposed.v1.core.dao.id.IntIdTable",
            "org.jetbrains.exposed.v1.core.dao.id.UIntIdTable",
            "org.jetbrains.exposed.v1.core.dao.id.LongIdTable",
            "org.jetbrains.exposed.v1.core.dao.id.ULongIdTable",
            "org.jetbrains.exposed.v1.core.dao.id.CompositeIdTable");

    /** What a receiver was in the older version, where it is not called the same there. */
    static final Map<String, String> BEFORE = Map.of(
            "io.ktor.server.routing.RoutingContext", "io.ktor.util.pipeline.PipelineContext",
            "io.ktor.server.routing.RoutingCall", "io.ktor.server.application.ApplicationCall",
            "io.ktor.server.routing.RoutingRequest", "io.ktor.server.request.ApplicationRequest");

    /** The packages that a file commonly imports whole, whose types are listed. */
    static final List<String> DECLARING = List.of(
            "io.ktor.server.application",
            "io.ktor.server.routing",
            "io.ktor.server.request",
            "io.ktor.server.response",
            "io.ktor.http",
            "org.jetbrains.exposed.v1.core",
            "org.jetbrains.exposed.v1.r2dbc",
            "kotlinx.coroutines",
            "kotlinx.coroutines.flow",
            "kotlinx.serialization",
            "kotlinx.serialization.json");

    record Jar(String group, String artifact, String version, String sha256, boolean older) {
        String file() {
            return artifact + "-" + version + ".jar";
        }

        URI url() {
            return URI.create("https://repo1.maven.org/maven2/" + group.replace('.', '/') + "/" + artifact + "/"
                    + version + "/" + file());
        }
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 3 && args[0].equals("fetch")) {
            fetch(pins(Path.of(args[1])), Path.of(args[2]));
        } else if (args.length == 5 && args[0].equals("write")) {
            write(pins(Path.of(args[1])), Path.of(args[2]), Path.of(args[3]), Path.of(args[4]));
        } else {
            throw new IllegalArgumentException("fetch PINS JARS | write PINS JARS DEFAULTS LIBRARIES");
        }
    }

    static List<Jar> pins(Path file) throws IOException {
        List<Jar> out = new ArrayList<>();
        for (String line : Files.readAllLines(file)) {
            String[] words = line.strip().split(" ");
            if (!words[0].equals("jar") && !words[0].equals("older")) continue;
            String[] at = words[1].split(":");
            out.add(new Jar(at[0], at[1], at[2], words[2], words[0].equals("older")));
        }
        out.sort((a, b) -> a.file().compareTo(b.file()));
        return out;
    }

    static String sha256(byte[] bytes) throws NoSuchAlgorithmException {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    static void fetch(List<Jar> jars, Path dir) throws Exception {
        HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build();
        for (Jar jar : jars) {
            Path target = dir.resolve(jar.file());
            if (Files.exists(target) && sha256(Files.readAllBytes(target)).equals(jar.sha256())) continue;
            HttpResponse<byte[]> response = client.send(
                    HttpRequest.newBuilder(jar.url()).build(), HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() != 200) {
                throw new IOException(jar.file() + ": HTTP " + response.statusCode());
            }
            if (!sha256(response.body()).equals(jar.sha256())) {
                throw new IOException(jar.file() + ": not the bytes that are pinned");
            }
            Path part = dir.resolve(jar.file() + ".part");
            Files.write(part, response.body());
            Files.move(part, target, StandardCopyOption.REPLACE_EXISTING);
            System.out.println("fetched " + jar.file());
        }
    }

    static void write(List<Jar> jars, Path dir, Path defaults, Path libraries) throws Exception {
        List<Path> current = new ArrayList<>();
        List<Path> older = new ArrayList<>();
        // What the older version is read with: the libraries it does not replace.
        List<Path> beside = new ArrayList<>();
        Path stdlib = null;
        for (Jar jar : jars) {
            Path path = dir.resolve(jar.file());
            if (!sha256(Files.readAllBytes(path)).equals(jar.sha256())) {
                throw new IOException(jar.file() + ": not the bytes that are pinned");
            }
            if (jar.older()) {
                older.add(path);
            } else if (jar.artifact().equals("kotlin-stdlib")) {
                stdlib = path;
            } else {
                current.add(path);
                if (!jar.group().equals("io.ktor")) beside.add(path);
            }
        }
        if (stdlib == null) throw new IOException("the pins name no kotlin-stdlib");

        Map<String, Package> packages = packages(current);
        Map<String, Package> before = packages(older);
        current.add(stdlib);
        Map<String, Members> receivers = receivers(current, RECEIVERS);
        List<Path> earlier = new ArrayList<>(older);
        earlier.addAll(beside);
        earlier.add(stdlib);
        List<String> wanted = RECEIVERS.stream()
                .filter(name -> name.startsWith("io.ktor."))
                .map(name -> BEFORE.getOrDefault(name, name))
                .distinct()
                .toList();
        Map<String, Members> earlierReceivers = receivers(earlier, wanted);

        String text = Files.readString(libraries);
        text = between(text, "quiet packages",
                quiet(jars, union(packages, before), defaultNames(Files.readString(defaults))));
        text = between(text, "answers and declared types",
                answers(receivers, earlierReceivers) + "\n" + declared(packages));
        Files.writeString(libraries, text);
    }

    /** What either declares: a name that any version brings may be brought. */
    static Map<String, Package> union(Map<String, Package> one, Map<String, Package> other) {
        Map<String, Package> out = new TreeMap<>();
        for (Map<String, Package> packages : List.of(one, other)) {
            packages.forEach((name, found) -> {
                Package all = out.computeIfAbsent(name, key -> new Package());
                all.classes.addAll(found.classes);
                all.names.addAll(found.names);
            });
        }
        return out;
    }

    static String between(String text, String what, String generated) throws IOException {
        String from = "// Generated from here by `make library-data`: " + what + ".\n";
        String to = "// Generated up to here: " + what + ".\n";
        int start = text.indexOf(from);
        int end = text.indexOf(to);
        if (start < 0 || end < start) throw new IOException("no marker lines for " + what);
        return text.substring(0, start + from.length()) + generated + text.substring(end);
    }

    // Reading the jars.

    static List<String> classes(Path jar, List<String> roots, boolean nested) throws IOException {
        List<String> out = new ArrayList<>();
        try (ZipFile zip = new ZipFile(jar.toFile())) {
            zip.stream().map(e -> e.getName()).forEach(name -> {
                if (!name.endsWith(".class") || name.startsWith("META-INF") || name.contains("module-info")) return;
                if (!nested && name.contains("$")) return;
                if (roots.stream().noneMatch(name::startsWith)) return;
                out.add(name.substring(0, name.length() - ".class".length()).replace('/', '.'));
            });
        }
        return out;
    }

    static String javap(String detail, Path jar, List<String> names) throws Exception {
        List<String> command = new ArrayList<>(List.of("javap", detail, "-p", "-cp", jar.toString()));
        command.addAll(names);
        Process process = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.DISCARD).start();
        String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        if (process.waitFor() != 0) throw new IOException("javap failed on " + jar.getFileName());
        return out;
    }

    /** What a package declares: its classes, the static names of its facades and what they are called in Kotlin. */
    static final class Package {
        final TreeSet<String> classes = new TreeSet<>();
        final TreeSet<String> names = new TreeSet<>();
    }

    static final Pattern THIS_CLASS = Pattern.compile("this_class: #\\d+\\s+// (\\S+)");
    static final Pattern METADATA_KIND = Pattern.compile("kotlin\\.Metadata\\(.*?\\n\\s+k=(\\d+)", Pattern.DOTALL);
    static final Pattern FACADE_STATIC = Pattern.compile(
            "^  (?:\\S+ )*static (?:\\S+ |<.*?> \\S+ )*?([A-Za-z_]\\w*)(?:-[\\w\\-]+)?\\(", Pattern.MULTILINE);
    static final Pattern GETTER = Pattern.compile("get([A-Z]\\w*)");
    static final Pattern D2 = Pattern.compile("\\n\\s+d2=\\[(.*)\\]\\n");
    static final Pattern QUOTED_NAME = Pattern.compile("\"([A-Za-z_]\\w*)\"");

    static String uncapitalised(String name) {
        return name.substring(0, 1).toLowerCase(java.util.Locale.ROOT) + name.substring(1);
    }

    static Map<String, Package> packages(List<Path> jars) throws Exception {
        Map<String, Package> out = new TreeMap<>();
        List<String> roots = List.of("io/ktor/", "org/jetbrains/exposed/", "kotlinx/");
        for (Path jar : jars) {
            List<String> names = classes(jar, roots, false);
            for (int i = 0; i < names.size(); i += 300) {
                String text = javap("-v", jar, names.subList(i, Math.min(i + 300, names.size())));
                String[] blocks = Pattern.compile("^Classfile ", Pattern.MULTILINE).split(text);
                for (String block : blocks) {
                    Matcher self = THIS_CLASS.matcher(block);
                    if (!self.find()) continue;
                    String full = self.group(1);
                    int slash = full.lastIndexOf('/');
                    String simple = full.substring(slash + 1);
                    String name = slash < 0 ? "" : full.substring(0, slash).replace('/', '.');
                    Package found = out.computeIfAbsent(name, key -> new Package());
                    if (!simple.endsWith("Kt")) found.classes.add(simple);
                    Matcher kind = METADATA_KIND.matcher(block);
                    // What is declared outside a class is in a facade, of kind 2, 4 or 5.
                    if (!kind.find() || !List.of("2", "4", "5").contains(kind.group(1))) continue;
                    Matcher declared = FACADE_STATIC.matcher(block);
                    while (declared.find()) {
                        found.names.add(declared.group(1));
                        Matcher getter = GETTER.matcher(declared.group(1));
                        if (getter.lookingAt()) found.names.add(uncapitalised(getter.group(1)));
                    }
                    Matcher d2 = D2.matcher(block);
                    if (d2.find()) {
                        Matcher quoted = QUOTED_NAME.matcher(d2.group(1));
                        while (quoted.find()) found.names.add(quoted.group(1));
                    }
                }
            }
        }
        return out;
    }

    record Static(String first, List<String> names) {}

    static final class Class_ {
        final List<String> supers = new ArrayList<>();
        final TreeSet<String> own = new TreeSet<>();
        final List<Static> statics = new ArrayList<>();
    }

    record Members(List<String> supers, TreeSet<String> names, TreeSet<String> extensions) {}

    static final Pattern HEAD = Pattern.compile(
            "^(?:public |protected |private )?(?:abstract |final |static )*(?:class|interface|enum) ([\\w.$]+)(.*)\\{");
    static final Pattern GENERIC = Pattern.compile("<[^<>]*>");
    static final Pattern UPS = Pattern.compile("(?:extends|implements) ([\\w.$, ]+?)(?= implements| \\{|$)");
    static final Pattern MEMBER = Pattern.compile(
            "^  ((?:(?:public|protected|private|static|final|abstract|synthetic|bridge|synchronized|native|default|varargs|transient|volatile) )*)"
                    + ".*?([\\w$\\-]+)(\\(.*\\))?;");
    static final Pattern ACCESSOR = Pattern.compile("(?:get|set)([A-Z]\\w*)");
    static final Pattern FIRST_PARAMETER = Pattern.compile("descriptor: \\((\\[*(?:L[\\w/$]+;|[A-Z]))");

    static Map<String, Members> receivers(List<Path> jars, List<String> listed) throws Exception {
        Map<String, Class_> classes = new LinkedHashMap<>();
        List<String> roots = List.of("io/ktor/", "org/jetbrains/exposed/", "kotlinx/", "kotlin/");
        for (Path jar : jars) {
            List<String> names = classes(jar, roots, true);
            for (int i = 0; i < names.size(); i += 400) {
                String[] lines =
                        javap("-s", jar, names.subList(i, Math.min(i + 400, names.size()))).split("\n", -1);
                read(lines, classes);
            }
        }
        Map<String, Members> out = new LinkedHashMap<>();
        for (String wanted : listed) {
            if (!classes.containsKey(wanted)) throw new IOException("no jar declares " + wanted);
            TreeSet<String> line = new TreeSet<>();
            above(wanted, classes, line);
            line.remove("java.lang.Object");
            TreeSet<String> members = new TreeSet<>();
            TreeSet<String> descriptors = new TreeSet<>(List.of("Ljava/lang/Object;"));
            for (String type : line) {
                Class_ found = classes.get(type);
                if (found != null) members.addAll(found.own);
                descriptors.add("L" + type.replace('.', '/') + ";");
            }
            // Extension functions are the statics of file facades, by their first parameter.
            TreeSet<String> extensions = new TreeSet<>();
            classes.forEach((name, found) -> {
                String simple = name.substring(name.lastIndexOf('.') + 1);
                String file = simple.contains("$") ? simple.substring(0, simple.indexOf('$')) : simple;
                if (!file.endsWith("Kt") && !file.endsWith("Kt__") && !simple.contains("__")) return;
                for (Static function : found.statics) {
                    if (descriptors.contains(function.first())) extensions.addAll(function.names());
                }
            });
            List<String> supers = new ArrayList<>(line);
            supers.remove(wanted);
            out.put(wanted, new Members(supers, lowerNames(members), lowerNames(extensions)));
        }
        return out;
    }

    static TreeSet<String> lowerNames(TreeSet<String> names) {
        TreeSet<String> out = new TreeSet<>(names);
        out.removeIf(name -> !name.matches("[a-z]\\w*"));
        return out;
    }

    static void above(String name, Map<String, Class_> classes, TreeSet<String> seen) {
        if (!seen.add(name)) return;
        Class_ found = classes.get(name);
        if (found != null) found.supers.forEach(up -> above(up, classes, seen));
    }

    static void read(String[] lines, Map<String, Class_> classes) {
        Class_ current = null;
        String currentName = null;
        for (int k = 0; k < lines.length; k++) {
            Matcher head = HEAD.matcher(lines[k]);
            if (head.lookingAt()) {
                currentName = head.group(1);
                current = new Class_();
                classes.put(currentName, current);
                String rest = head.group(2);
                for (int depth = 0; depth < 3; depth++) rest = GENERIC.matcher(rest).replaceAll("");
                Matcher ups = UPS.matcher(rest);
                while (ups.find()) {
                    for (String up : ups.group(1).split(",")) {
                        if (!up.strip().isEmpty()) current.supers.add(up.strip());
                    }
                }
                continue;
            }
            Matcher member = MEMBER.matcher(lines[k]);
            if (current == null || !member.lookingAt()) continue;
            String modifiers = member.group(1);
            String name = member.group(2);
            // The functions only written in place are private in the standard library's jar.
            boolean inPlace = currentName.startsWith("kotlin.") && modifiers.contains("static");
            if (name.contains("$") || (modifiers.contains("private") && !inPlace)) continue;
            name = name.contains("-") ? name.substring(0, name.indexOf('-')) : name;
            List<String> found = new ArrayList<>(List.of(name));
            Matcher accessor = ACCESSOR.matcher(name);
            if (accessor.lookingAt()) found.add(uncapitalised(accessor.group(1)));
            if (modifiers.contains("static")) {
                String descriptor = k + 1 < lines.length ? lines[k + 1].strip() : "";
                Matcher first = FIRST_PARAMETER.matcher(descriptor);
                if (first.lookingAt()) current.statics.add(new Static(first.group(1), found));
            } else {
                current.own.addAll(found);
            }
        }
    }

    // Writing Blood.

    static List<String> wrap(Iterable<String> words, int width) {
        List<String> lines = new ArrayList<>();
        String line = "";
        for (String word : words) {
            if (!line.isEmpty() && line.length() + 1 + word.length() > width) {
                lines.add(line);
                line = word;
            } else {
                line = line.isEmpty() ? word : line + " " + word;
            }
        }
        if (!line.isEmpty()) lines.add(line);
        return lines;
    }

    /** The names that need no import, as the plugin lists them. */
    static TreeSet<String> defaultNames(String source) throws IOException {
        int from = source.indexOf("fn default_types");
        int to = source.indexOf("fn wider_types");
        if (from < 0 || to < from) throw new IOException("the default names are not where they were");
        TreeSet<String> out = new TreeSet<>();
        Matcher quoted = Pattern.compile("\"([^\"]*)\"").matcher(source.substring(from, to));
        while (quoted.find()) {
            for (String word : quoted.group(1).split("\\s+")) {
                if (word.matches("[A-Za-z_]\\w*")) out.add(word);
            }
        }
        return out;
    }

    static String versionOf(List<Jar> jars, String artifact, boolean older) throws IOException {
        for (Jar jar : jars) {
            if (jar.older() == older && jar.artifact().equals(artifact)) return jar.version();
        }
        throw new IOException("the pins name no " + artifact);
    }

    static String quiet(List<Jar> jars, Map<String, Package> packages, TreeSet<String> defaults) throws IOException {
        List<String> silent = new ArrayList<>();
        List<String> loud = new ArrayList<>();
        for (String root : ROOTS) {
            List<String> words = new ArrayList<>();
            packages.forEach((name, found) -> {
                if (!name.equals(root) && !name.startsWith(root + ".")) return;
                if (name.contains(".internal")) return;
                TreeSet<String> declared = new TreeSet<>(found.classes);
                declared.addAll(found.names);
                declared.retainAll(defaults);
                if (declared.isEmpty()) words.add(name);
            });
            silent.addAll(wrap(words, 99));
        }
        packages.forEach((name, found) -> {
            if (ROOTS.stream().noneMatch(root -> name.equals(root) || name.startsWith(root + "."))) return;
            if (name.contains(".internal")) return;
            TreeSet<String> declared = new TreeSet<>(found.classes);
            declared.addAll(found.names);
            declared.retainAll(defaults);
            if (!declared.isEmpty()) {
                loud.add("    add_quiet(mut out, \"" + String.join(" ", declared) + "\", \"" + name + "\")");
            }
        });
        StringBuilder out = new StringBuilder();
        out.append("/// The packages whose wildcard import leaves the names that need no import as they are, with those\n");
        out.append("/// of them that each declares anyway. Read from the jars of Ktor ")
                .append(versionOf(jars, "ktor-server-core-jvm", false))
                .append(" and ")
                .append(versionOf(jars, "ktor-server-core-jvm", true))
                .append(", Exposed ")
                .append(versionOf(jars, "exposed-core", false))
                .append(",\n/// kotlinx.coroutines ")
                .append(versionOf(jars, "kotlinx-coroutines-core-jvm", false))
                .append(" and kotlinx.serialization ")
                .append(versionOf(jars, "kotlinx-serialization-core-jvm", false))
                .append("; `java.util` declares the same types.\n");
        out.append("priv fn quiet_packages() -> Vec<aleph.core.Quiet> {\n");
        out.append("    let out: Vec<aleph.core.Quiet> = []\n");
        out.append("    add_quiet(mut out, \"\", \"java.util\")\n");
        for (String line : silent) out.append("    add_quiet(mut out, \"\", \"").append(line).append("\")\n");
        for (String line : loud) out.append(line).append('\n');
        out.append("    out\n}\n");
        return out.toString();
    }

    /** The extensions that every one of the receivers has. */
    static TreeSet<String> everywhere(Map<String, Members> receivers) {
        TreeSet<String> common = null;
        for (Members members : receivers.values()) {
            if (common == null) common = new TreeSet<>(members.extensions());
            else common.retainAll(members.extensions());
        }
        return common;
    }

    /**
     * What a receiver answers to is what it does in any version read, but for the extensions that the
     * older version has for any value at all: those are called only where a file imports them, and
     * would leave their names unsure inside every block.
     */
    static String answers(Map<String, Members> receivers, Map<String, Members> earlier) {
        TreeSet<String> common = everywhere(receivers);
        TreeSet<String> anyBefore = everywhere(earlier);
        StringBuilder out = new StringBuilder();
        out.append("/// The extensions the libraries have for any value at all.\n");
        out.append("priv fn everywhere() -> str {\n");
        List<String> lines = wrap(common, 104);
        out.append("    let out = \"").append(lines.get(0)).append("\"\n");
        for (String line : lines.subList(1, lines.size())) {
            out.append("    out.push(\" ").append(line).append("\")\n");
        }
        out.append("    out\n}\n\n");
        out.append("/// What each receiver answers to beside that: its members, those it takes over, and the extensions for\n");
        out.append("/// it. Read from the jars, and holding more than is so rather than less.\n");
        out.append("priv fn answers() -> Vec<aleph.core.Answers> {\n");
        out.append("    let out: Vec<aleph.core.Answers> = []\n");
        for (Map.Entry<String, Members> entry : receivers.entrySet()) {
            TreeSet<String> names = new TreeSet<>(entry.getValue().names());
            names.addAll(entry.getValue().extensions());
            Members before = entry.getKey().startsWith("io.ktor.")
                    ? earlier.get(BEFORE.getOrDefault(entry.getKey(), entry.getKey()))
                    : null;
            if (before != null) {
                names.addAll(before.names());
                TreeSet<String> own = new TreeSet<>(before.extensions());
                own.removeAll(anyBefore);
                names.addAll(own);
            }
            names.removeAll(common);
            out.append("    add_answers(\n        mut out, \"").append(entry.getKey()).append("\",\n        [\n");
            for (String line : wrap(names, 100)) out.append("            \"").append(line).append("\",\n");
            out.append("        ],\n    )\n");
        }
        out.append("    out\n}\n");
        return out.toString();
    }

    static String declared(Map<String, Package> packages) throws IOException {
        StringBuilder out = new StringBuilder();
        out.append("/// The types that the packages a file commonly imports whole declare. Two wildcard imports that\n");
        out.append("/// declare one name do not compile where it is used, so a name one of these declares is the one meant.\n");
        out.append("priv fn declared_types() -> Vec<aleph.core.DeclaredTypes> {\n    [\n");
        for (String name : DECLARING) {
            Package found = packages.get(name);
            if (found == null) throw new IOException("no jar declares " + name);
            TreeSet<String> types = new TreeSet<>(found.classes);
            types.removeIf(type -> !type.matches("[A-Z]\\w*"));
            out.append("        declared(\n            \"").append(name).append("\",\n            [\n");
            for (String line : wrap(types, 104)) out.append("                \"").append(line).append("\",\n");
            out.append("            ],\n        ),\n");
        }
        out.append("    ]\n}\n");
        return out.toString();
    }
}
