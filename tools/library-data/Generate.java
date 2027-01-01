import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Member;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * Writes the parts of the Kotlin plugin's libraries.blood that are read from the jars of the
 * libraries, the part of the JVM platform's frameworks.blood that is read from the jars of the
 * frameworks, and the part of the Java plugin's jdk.blood that is read from the JDK it runs on,
 * between their marker lines. What is written by hand stays as it is.
 *
 * <pre>
 *   java Generate.java fetch PINS JARS                                         downloads what is missing
 *   java Generate.java write PINS JARS DEFAULTS LIBRARIES FRAMEWORKS JDK       needs no network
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

    /**
     * The names of functions that a framework follows, or reads around what it follows. Of these alone is
     * told which package declares them and which receiver has them as a member, so that an import of all can
     * be certain of one.
     */
    static final List<String> ASKED = List.of(
            "accept", "application", "authenticate", "contentType", "delete", "embeddedServer", "get",
            "handle", "head", "header", "host", "localPort", "method", "optionalParam", "options", "param",
            "patch", "port", "post", "put", "rateLimit", "resource", "route", "routing", "testApplication",
            "withTestApplication");

    /** The packages that a file commonly imports whole, whose types are listed. */
    static final List<String> DECLARING = List.of(
            "io.ktor.server.application",
            "io.ktor.server.routing",
            "io.ktor.server.request",
            "io.ktor.server.response",
            "io.ktor.http",
            "io.ktor.resources",
            "org.jetbrains.exposed.v1.core",
            "org.jetbrains.exposed.v1.r2dbc",
            "kotlinx.coroutines",
            "kotlinx.coroutines.flow",
            "kotlinx.serialization",
            "kotlinx.serialization.json");

    /**
     * The packages of the frameworks whose types are told to Java and Kotlin alike, read from the
     * `types` lines of the pins; not the packages under them.
     */
    static final List<String> FRAMEWORK_PACKAGES = List.of(
            "io.quarkus.arc",
            "io.quarkus.arc.profile",
            "io.quarkus.arc.properties",
            "io.quarkus.hibernate.orm.panache",
            "io.quarkus.hibernate.orm.panache.kotlin",
            "io.quarkus.hibernate.reactive.panache",
            "io.quarkus.hibernate.reactive.panache.kotlin",
            "io.quarkus.panache.common",
            "io.quarkus.runtime",
            "io.quarkus.runtime.annotations",
            "jakarta.annotation",
            "jakarta.annotation.security",
            "jakarta.enterprise.context",
            "jakarta.enterprise.event",
            "jakarta.enterprise.inject",
            "jakarta.inject",
            "jakarta.persistence",
            "jakarta.persistence.criteria",
            "jakarta.servlet",
            "jakarta.servlet.annotation",
            "jakarta.servlet.http",
            "jakarta.transaction",
            "jakarta.validation",
            "jakarta.validation.constraints",
            "jakarta.ws.rs",
            "jakarta.ws.rs.client",
            "jakarta.ws.rs.container",
            "jakarta.ws.rs.core",
            "jakarta.ws.rs.ext",
            "jakarta.ws.rs.sse",
            "lombok",
            "lombok.experimental",
            "lombok.extern.slf4j",
            "org.assertj.core.api",
            "org.eclipse.microprofile.config",
            "org.eclipse.microprofile.config.inject",
            "org.junit",
            "org.junit.rules",
            "org.junit.runner",
            "org.junit.jupiter.api",
            "org.junit.jupiter.api.condition",
            "org.junit.jupiter.api.extension",
            "org.junit.jupiter.api.io",
            "org.junit.jupiter.params",
            "org.junit.jupiter.params.provider",
            "org.mockito",
            "org.mockito.junit",
            "org.mockito.junit.jupiter",
            "org.springframework.beans.factory",
            "org.springframework.beans.factory.annotation",
            "org.springframework.boot",
            "org.springframework.boot.autoconfigure",
            "org.springframework.boot.autoconfigure.condition",
            "org.springframework.boot.context.properties",
            "org.springframework.boot.test.autoconfigure.web.servlet",
            "org.springframework.boot.test.context",
            "org.springframework.boot.webmvc.test.autoconfigure",
            "org.springframework.context",
            "org.springframework.context.annotation",
            "org.springframework.context.event",
            "org.springframework.data.annotation",
            "org.springframework.data.domain",
            "org.springframework.data.jpa.repository",
            "org.springframework.data.repository",
            "org.springframework.data.repository.query",
            "org.springframework.http",
            "org.springframework.scheduling.annotation",
            "org.springframework.stereotype",
            "org.springframework.test.context",
            "org.springframework.test.web.servlet",
            "org.springframework.transaction.annotation",
            "org.springframework.web.bind",
            "org.springframework.web.bind.annotation",
            "org.springframework.web.client",
            "org.springframework.web.servlet",
            "org.springframework.web.servlet.config.annotation");

    /**
     * The packages and the types of frameworks that code takes over and whose member names are all told, so
     * that a name which is not among them is known not to be theirs. A type that no jar has gets no row.
     */
    static final List<String> ANSWERING_PACKAGES = List.of(
            "io.quarkus.hibernate.orm.panache",
            "io.quarkus.hibernate.orm.panache.kotlin",
            "io.quarkus.hibernate.reactive.panache",
            "io.quarkus.hibernate.reactive.panache.kotlin");

    static final List<String> ANSWERING_TYPES = List.of(
            "PanacheCompanion",
            "PanacheCompanionBase",
            "PanacheEntity",
            "PanacheEntityBase",
            "PanacheRepository",
            "PanacheRepositoryBase");

    /** The packages of the JDK whose types are told to the Java plugin; not the packages under them. */
    static final List<String> JDK_PACKAGES = List.of(
            "java.lang",
            "java.util",
            "java.util.function",
            "java.util.concurrent",
            "java.util.stream",
            "java.io",
            "java.nio.file",
            "java.time",
            "java.math",
            "java.net");

    /**
     * Types outside those packages that code commonly takes over, or that the code the list was
     * measured on does. Their members are told with those of the packages' types.
     */
    static final List<String> JDK_TAKEN_OVER = List.of(
            "com.sun.net.httpserver.HttpHandler",
            "com.sun.source.util.TreePathScanner",
            "java.awt.event.ActionListener",
            "java.awt.event.KeyAdapter",
            "java.awt.event.MouseAdapter",
            "java.awt.event.WindowAdapter",
            "java.beans.PropertyChangeListener",
            "java.lang.annotation.Annotation",
            "java.lang.ref.SoftReference",
            "java.lang.ref.WeakReference",
            "java.lang.reflect.InvocationHandler",
            "java.nio.channels.CompletionHandler",
            "java.nio.channels.ReadableByteChannel",
            "java.nio.channels.SeekableByteChannel",
            "java.nio.channels.WritableByteChannel",
            "java.security.Principal",
            "java.security.PrivilegedAction",
            "java.security.PrivilegedExceptionAction",
            "java.security.cert.CertificateException",
            "java.sql.Connection",
            "java.sql.Driver",
            "java.sql.SQLException",
            "java.text.Format",
            "java.time.temporal.Temporal",
            "java.time.temporal.TemporalAccessor",
            "java.time.temporal.TemporalAdjuster",
            "java.time.temporal.TemporalQuery",
            "java.util.concurrent.locks.AbstractQueuedSynchronizer",
            "java.util.concurrent.locks.Lock",
            "java.util.concurrent.locks.ReadWriteLock",
            "java.util.logging.Filter",
            "java.util.logging.Formatter",
            "java.util.logging.Handler",
            "java.util.logging.StreamHandler",
            "java.util.zip.GZIPInputStream",
            "java.util.zip.GZIPOutputStream",
            "java.util.zip.ZipInputStream",
            "java.util.zip.ZipOutputStream",
            "javax.annotation.processing.AbstractProcessor",
            "javax.net.ssl.HostnameVerifier",
            "javax.net.ssl.SSLSocketFactory",
            "javax.net.ssl.X509ExtendedTrustManager",
            "javax.net.ssl.X509TrustManager",
            "javax.security.auth.callback.CallbackHandler",
            "javax.sql.DataSource",
            "org.xml.sax.helpers.DefaultHandler");

    /** A pin: `kind` is its first word, `jar`, `older` or `types`. */
    record Jar(String group, String artifact, String version, String sha256, String kind) {
        boolean older() {
            return kind.equals("older");
        }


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
        } else if (args.length == 7 && args[0].equals("write")) {
            write(pins(Path.of(args[1])), Path.of(args[2]), Path.of(args[3]), Path.of(args[4]));
            writeFrameworks(pins(Path.of(args[1])), Path.of(args[2]), Path.of(args[5]));
            writeJdk(Path.of(args[6]));
        } else {
            throw new IllegalArgumentException(
                    "fetch PINS JARS | write PINS JARS DEFAULTS LIBRARIES FRAMEWORKS JDK");
        }
    }

    static List<Jar> pins(Path file) throws IOException {
        List<Jar> out = new ArrayList<>();
        for (String line : Files.readAllLines(file)) {
            String[] words = line.strip().split(" ");
            if (!List.of("jar", "older", "types").contains(words[0])) continue;
            String[] at = words[1].split(":");
            out.add(new Jar(at[0], at[1], at[2], words[2], words[0]));
        }
        out.sort((a, b) -> a.file().compareTo(b.file()));
        return out;
    }

    static String sha256(byte[] bytes) throws NoSuchAlgorithmException {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    /** Says of every jar that could not be had why, so that a new pin is made from one run. */
    static void fetch(List<Jar> jars, Path dir) throws Exception {
        HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build();
        List<String> refused = new ArrayList<>();
        for (Jar jar : jars) {
            Path target = dir.resolve(jar.file());
            if (Files.exists(target) && sha256(Files.readAllBytes(target)).equals(jar.sha256())) continue;
            HttpResponse<byte[]> response = client.send(
                    HttpRequest.newBuilder(jar.url()).build(), HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() != 200) {
                refused.add(jar.file() + ": HTTP " + response.statusCode());
                continue;
            }
            String found = sha256(response.body());
            if (!found.equals(jar.sha256())) {
                refused.add(jar.file() + ": not the bytes that are pinned, which are " + found);
                continue;
            }
            Path part = dir.resolve(jar.file() + ".part");
            Files.write(part, response.body());
            Files.move(part, target, StandardCopyOption.REPLACE_EXISTING);
            System.out.println("fetched " + jar.file());
        }
        if (!refused.isEmpty()) throw new IOException(String.join("\n", refused));
    }

    static Path checked(Jar jar, Path dir) throws Exception {
        Path path = dir.resolve(jar.file());
        if (!sha256(Files.readAllBytes(path)).equals(jar.sha256())) {
            throw new IOException(jar.file() + ": not the bytes that are pinned");
        }
        return path;
    }

    static void write(List<Jar> jars, Path dir, Path defaults, Path libraries) throws Exception {
        List<Path> current = new ArrayList<>();
        List<Path> older = new ArrayList<>();
        // What the older version is read with: the libraries it does not replace.
        List<Path> beside = new ArrayList<>();
        Path stdlib = null;
        for (Jar jar : jars) {
            if (jar.kind().equals("types")) continue;
            Path path = checked(jar, dir);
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
                answers(receivers, earlierReceivers) + "\n" + declared(packages) + "\n"
                        + functions(jars, List.of(
                                functions(current), functions(older), members(receivers, earlierReceivers))));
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

    // Reading what a facade of Kotlin says of its functions, in its `kotlin.Metadata`: the method names of a
    // class file are those for Java, which may be others.

    /**
     * By package, the functions of `ASKED` that Kotlin code can call by the package's name: those written at
     * the top of a file of it that are neither private nor internal. Every package with a class has a row.
     */
    static Map<String, TreeSet<String>> functions(List<Path> jars) throws IOException {
        Map<String, TreeSet<String>> out = new TreeMap<>();
        List<String> roots = List.of("io/ktor/", "org/jetbrains/exposed/", "kotlinx/");
        for (Path jar : jars) {
            try (ZipFile zip = new ZipFile(jar.toFile())) {
                for (String name : classes(jar, roots, false)) {
                    String in = name.substring(0, Math.max(0, name.lastIndexOf('.')));
                    if (in.contains(".internal")) continue;
                    TreeSet<String> found = out.computeIfAbsent(in, key -> new TreeSet<>());
                    ZipEntry entry = zip.getEntry(name.replace('.', '/') + ".class");
                    found.addAll(topFunctions(zip.getInputStream(entry).readAllBytes()));
                }
            }
        }
        return out;
    }

    /** The members of each receiver that have a name of `ASKED`, in any version read. */
    static Map<String, TreeSet<String>> members(Map<String, Members> receivers, Map<String, Members> earlier) {
        Map<String, TreeSet<String>> out = new TreeMap<>();
        receivers.forEach((name, members) -> {
            TreeSet<String> names = new TreeSet<>(members.names());
            Members before = name.startsWith("io.ktor.") ? earlier.get(BEFORE.getOrDefault(name, name)) : null;
            if (before != null) names.addAll(before.names());
            names.retainAll(ASKED);
            out.put(name, names);
        });
        return out;
    }

    /**
     * The functions of `ASKED` in one class file: none unless it is the facade of a file (kind 2) or a part
     * of one that several files make (kind 5), whose metadata lists what is written at their top.
     */
    static List<String> topFunctions(byte[] bytes) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(bytes));
        Pool pool = pool(in);
        // The flags, the class and what it extends, then the interfaces.
        in.skipNBytes(6);
        in.skipNBytes(2L * in.readUnsignedShort());
        // The fields and then the methods.
        for (int list = 0; list < 2; list++) {
            for (int left = in.readUnsignedShort(); left > 0; left--) {
                in.skipNBytes(6);
                for (int held = in.readUnsignedShort(); held > 0; held--) {
                    in.skipNBytes(2);
                    in.skipNBytes(in.readInt());
                }
            }
        }
        for (int held = in.readUnsignedShort(); held > 0; held--) {
            String attribute = pool.texts()[in.readUnsignedShort()];
            int length = in.readInt();
            if (!attribute.equals("RuntimeVisibleAnnotations")) {
                in.skipNBytes(length);
                continue;
            }
            for (int left = in.readUnsignedShort(); left > 0; left--) {
                String type = pool.texts()[in.readUnsignedShort()];
                Map<String, Object> values = pairs(in, pool);
                if (!type.equals("Lkotlin/Metadata;")) continue;
                int kind = (Integer) values.get("k");
                if (kind != 2 && kind != 5) return List.of();
                return declaredIn((List<?>) values.get("d1"), (List<?>) values.get("d2"));
            }
        }
        return List.of();
    }

    /** The values that one annotation gives, by their names. */
    static Map<String, Object> pairs(DataInputStream in, Pool pool) throws IOException {
        Map<String, Object> out = new LinkedHashMap<>();
        for (int left = in.readUnsignedShort(); left > 0; left--) {
            String name = pool.texts()[in.readUnsignedShort()];
            out.put(name, value(in, pool));
        }
        return out;
    }

    /** A number, a text or a list; null for a value of another kind. */
    static Object value(DataInputStream in, Pool pool) throws IOException {
        int tag = in.readUnsignedByte();
        switch (tag) {
            case 'B', 'C', 'I', 'S', 'Z' -> {
                return pool.numbers()[in.readUnsignedShort()];
            }
            case 's' -> {
                return pool.texts()[in.readUnsignedShort()];
            }
            case 'D', 'F', 'J', 'c' -> in.skipNBytes(2);
            case 'e' -> in.skipNBytes(4);
            case '@' -> {
                in.skipNBytes(2);
                pairs(in, pool);
            }
            case '[' -> {
                List<Object> out = new ArrayList<>();
                for (int left = in.readUnsignedShort(); left > 0; left--) out.add(value(in, pool));
                return out;
            }
            default -> throw new IOException("an annotation value of an unknown kind: " + tag);
        }
        return null;
    }

    /**
     * The functions of `ASKED` that the two lists of a facade's metadata declare and that are public. `data`
     * holds two messages of protobuf, the table of the texts and then the package; a function names itself by
     * its place in that table, which leads to `strings`.
     */
    static List<String> declaredIn(List<?> data, List<?> strings) throws IOException {
        StringBuilder joined = new StringBuilder();
        for (Object one : data) joined.append((String) one);
        // The marker of the encoding that every compiler since 1.4 writes: a byte in each character.
        if (joined.isEmpty() || joined.charAt(0) != 0) throw new IOException("metadata in an encoding not read");
        byte[] bytes = new byte[joined.length() - 1];
        for (int i = 0; i < bytes.length; i++) bytes[i] = (byte) joined.charAt(i + 1);
        ByteArrayInputStream in = new ByteArrayInputStream(bytes);
        byte[] table = in.readNBytes((int) varint(in));
        List<Map<Integer, List<Object>>> records = new ArrayList<>();
        for (Object one : message(table).getOrDefault(1, List.of())) {
            Map<Integer, List<Object>> record = message((byte[]) one);
            // One record can stand for several places after one another.
            for (long left = number(record, 1, 1); left > 0; left--) records.add(record);
        }
        List<String> out = new ArrayList<>();
        for (Object one : message(in.readAllBytes()).getOrDefault(3, List.of())) {
            Map<Integer, List<Object>> function = message((byte[]) one);
            // Public is 3 of the visibilities, which the flags hold above their first bit.
            if (((number(function, 9, 6) >> 1) & 7) != 3) continue;
            int at = (int) number(function, 2, 0);
            Map<Integer, List<Object>> record = at < records.size() ? records.get(at) : Map.of();
            // A text of its own, or one cut from another; no name of a function is made up in another way.
            String name = record.containsKey(6)
                    ? new String((byte[]) record.get(6).get(0), StandardCharsets.UTF_8)
                    : (String) strings.get(at);
            if (record.containsKey(3) || record.containsKey(4) || record.containsKey(5)) {
                throw new IOException("the name of a function is written in a way that is not read: " + name);
            }
            if (ASKED.contains(name)) out.add(name);
        }
        return out;
    }

    static long varint(ByteArrayInputStream in) throws IOException {
        long out = 0;
        for (int shift = 0; shift < 64; shift += 7) {
            int next = in.read();
            if (next < 0) break;
            out |= (long) (next & 0x7f) << shift;
            if ((next & 0x80) == 0) return out;
        }
        throw new IOException("a number that does not end");
    }

    /** The fields of one message of protobuf, by their numbers: a number for each that is one, else its bytes. */
    static Map<Integer, List<Object>> message(byte[] bytes) throws IOException {
        Map<Integer, List<Object>> out = new LinkedHashMap<>();
        ByteArrayInputStream in = new ByteArrayInputStream(bytes);
        while (in.available() > 0) {
            long key = varint(in);
            Object value = switch ((int) (key & 7)) {
                case 0 -> varint(in);
                case 1 -> in.readNBytes(8);
                case 2 -> in.readNBytes((int) varint(in));
                case 5 -> in.readNBytes(4);
                default -> throw new IOException("a field of an unknown kind");
            };
            out.computeIfAbsent((int) (key >>> 3), field -> new ArrayList<>()).add(value);
        }
        return out;
    }

    static long number(Map<Integer, List<Object>> message, int field, long absent) {
        List<Object> found = message.get(field);
        return found == null ? absent : (Long) found.get(found.size() - 1);
    }

    /**
     * `rows` are the functions of the current version, those of the older one and the members of the
     * receivers. A package that both versions have declares for sure what both declare.
     */
    static String functions(List<Jar> jars, List<Map<String, TreeSet<String>>> rows) throws IOException {
        Map<String, TreeSet<String>> current = rows.get(0);
        Map<String, TreeSet<String>> older = rows.get(1);
        TreeSet<String> packages = new TreeSet<>(current.keySet());
        packages.addAll(older.keySet());
        // By what is had for sure and what only partly, the packages and types that have just that.
        Map<List<String>, List<String>> same = new LinkedHashMap<>();
        same.put(List.of("", ""), new ArrayList<>());
        for (String name : packages) {
            TreeSet<String> some = new TreeSet<>(current.getOrDefault(name, older.get(name)));
            TreeSet<String> sure = new TreeSet<>(some);
            if (older.containsKey(name)) {
                some.addAll(older.get(name));
                sure.retainAll(older.get(name));
            }
            some.removeAll(sure);
            same.computeIfAbsent(List.of(String.join(" ", sure), String.join(" ", some)), key -> new ArrayList<>())
                    .add(name);
        }
        rows.get(2).forEach((name, members) ->
                same.computeIfAbsent(List.of(String.join(" ", members), ""), key -> new ArrayList<>()).add(name));

        StringBuilder out = new StringBuilder();
        out.append("/// The names of functions of which the rows of `declared_functions` tell.\n");
        out.append("priv fn asked_functions() -> Vec<str> {\n    [\n");
        for (String line : wrap(ASKED.stream().map(name -> '"' + name + "\",").toList(), 104)) {
            out.append("        ").append(line).append('\n');
        }
        out.append("    ]\n}\n\n");
        out.append("/// Which of them each package declares at its top, and which each receiver has as a member: a row for\n");
        out.append("/// every one read, also one with none. Read from the metadata of the jars of Ktor ")
                .append(versionOf(jars, "ktor-server-core-jvm", false))
                .append(" and ")
                .append(versionOf(jars, "ktor-server-core-jvm", true))
                .append(",\n/// Exposed and the kotlinx libraries.\n");
        out.append("priv fn declared_functions() -> Vec<aleph.core.DeclaredFunctions> {\n");
        out.append("    let out: Vec<aleph.core.DeclaredFunctions> = []\n");
        same.forEach((had, names) -> {
            for (String line : wrap(names, 99)) {
                out.append("    add_functions(\n        mut out, ")
                        .append(list(words(had.get(0)), "        ")).append(", ")
                        .append(list(words(had.get(1)), "        ")).append(",\n        \"")
                        .append(line).append("\",\n    )\n");
            }
        });
        out.append("    out\n}\n");
        return out.toString();
    }

    static List<String> words(String line) {
        return line.isEmpty() ? List.of() : List.of(line.split(" "));
    }

    // Reading the jars of the frameworks, whose class files are read here: what may name a type is told
    // by the flags of the class file, and a class that a library of its own declares need not be there.

    /**
     * What a class file says of itself. `outer` is empty for a type at the top. `ups` are the types it
     * extends and implements, `members` the names of what code below it may reach, and `companion` says
     * that it has a Kotlin companion, whose names are not among them.
     */
    record ClassFile(
            String name, String outer, String simple, boolean seen,
            List<String> ups, Below members, boolean companion) {}

    /**
     * The names below a type, by what code may do with them: of methods; of fields and member types; those
     * that Kotlin reads for getters; and of the methods that a call with nothing in its parentheses can mean,
     * without parameters or with a vararg alone.
     */
    record Below(
            TreeSet<String> methods, TreeSet<String> values, TreeSet<String> properties, TreeSet<String> bare) {

        static Below none() {
            return new Below(new TreeSet<>(), new TreeSet<>(), new TreeSet<>(), new TreeSet<>());
        }

        void add(Below other) {
            methods.addAll(other.methods);
            values.addAll(other.values);
            properties.addAll(other.properties);
            bare.addAll(other.bare);
        }

        /** A name that a method has is of a method, and a property only where no field or type has the name. */
        List<List<String>> apart() {
            TreeSet<String> only = new TreeSet<>(values);
            only.removeAll(methods);
            TreeSet<String> read = new TreeSet<>(properties);
            read.removeAll(methods);
            read.removeAll(only);
            return List.of(List.copyOf(methods), List.copyOf(only), List.copyOf(read), List.copyOf(bare));
        }
    }

    /** A parameter list of one array, which a method with a vararg alone has. */
    static final Pattern ONE_ARRAY = Pattern.compile("\\(\\[+(?:L[^;]*;|[BCDFIJSZ])\\).*");

    /** The constants of a class file: its texts, and for a number or a class what it holds or names. */
    record Pool(String[] texts, int[] numbers) {}

    /** Reads a class file up to the end of its constants. */
    static Pool pool(DataInputStream in) throws IOException {
        if (in.readInt() != 0xcafebabe) throw new IOException("not a class file");
        in.readInt();
        int count = in.readUnsignedShort();
        String[] texts = new String[count];
        int[] numbers = new int[count];
        for (int i = 1; i < count; i++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1 -> texts[i] = in.readUTF();
                case 3 -> numbers[i] = in.readInt();
                case 7 -> numbers[i] = in.readUnsignedShort();
                case 8, 16, 19, 20 -> in.skipNBytes(2);
                case 15 -> in.skipNBytes(3);
                case 4, 9, 10, 11, 12, 17, 18 -> in.skipNBytes(4);
                // A long or a double takes two places.
                case 5, 6 -> {
                    in.skipNBytes(8);
                    i++;
                }
                default -> throw new IOException("a constant of an unknown kind: " + tag);
            }
        }
        return new Pool(texts, numbers);
    }

    /** Null for a class that no source can name: one of a body, an anonymous or a written one. */
    static ClassFile classFile(byte[] bytes) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(bytes));
        Pool pool = pool(in);
        String[] texts = pool.texts();
        int[] classes = pool.numbers();
        int flags = in.readUnsignedShort();
        String name = texts[classes[in.readUnsignedShort()]];
        List<String> ups = new ArrayList<>();
        int superclass = in.readUnsignedShort();
        if (superclass != 0) ups.add(texts[classes[superclass]]);
        for (int left = in.readUnsignedShort(); left > 0; left--) ups.add(texts[classes[in.readUnsignedShort()]]);
        Below members = Below.none();
        // The fields and then the methods.
        for (int list = 0; list < 2; list++) {
            for (int left = in.readUnsignedShort(); left > 0; left--) {
                int access = in.readUnsignedShort();
                String member = texts[in.readUnsignedShort()];
                String descriptor = texts[in.readUnsignedShort()];
                // A static method of an interface is not taken over.
                boolean kept = list == 0 || (flags & 0x0200) == 0 || (access & 0x0008) == 0;
                if (kept && (access & 0x0005) != 0) {
                    String written = writtenName(member);
                    if (written != null && list == 0) members.values().add(written);
                    if (written != null && list == 1) addMethod(members, written, descriptor, (access & 0x0080) != 0);
                }
                for (int held = in.readUnsignedShort(); held > 0; held--) {
                    in.skipNBytes(2);
                    in.skipNBytes(in.readInt());
                }
            }
        }
        boolean companion = false;
        ClassFile nested = null;
        for (int held = in.readUnsignedShort(); held > 0; held--) {
            String attribute = texts[in.readUnsignedShort()];
            int length = in.readInt();
            if (!attribute.equals("InnerClasses")) {
                in.skipNBytes(length);
                continue;
            }
            for (int left = in.readUnsignedShort(); left > 0; left--) {
                int inner = in.readUnsignedShort();
                int outer = in.readUnsignedShort();
                int simple = in.readUnsignedShort();
                int found = in.readUnsignedShort();
                if (outer != 0 && simple != 0 && texts[classes[outer]].equals(name)) {
                    if (texts[simple].equals("Companion")) companion = true;
                    // A member type that code below sees, not one that a compiler wrote.
                    if ((found & 0x0005) != 0 && (found & 0x1000) == 0) members.values().add(texts[simple]);
                }
                if (!texts[classes[inner]].equals(name)) continue;
                if (outer == 0 || simple == 0) return null;
                // Public, and static: the other kind is of a value, and no static import brings it.
                boolean seen = (found & 0x1009) == 0x0009;
                nested = new ClassFile(name, texts[classes[outer]], texts[simple], seen, ups, members, false);
            }
        }
        if (nested != null) {
            return new ClassFile(
                    name, nested.outer(), nested.simple(), nested.seen(), ups, members, companion);
        }
        boolean seen = (flags & 0x9001) == 0x0001;
        return new ClassFile(name, "", name.substring(name.lastIndexOf('/') + 1), seen, ups, members, companion);
    }

    /**
     * The name that source writes for a field or a method: none for one that a compiler made for itself,
     * which has a `$`, and without what Kotlin puts behind a `-`.
     */
    static String writtenName(String name) {
        if (name.contains("$") || name.startsWith("<")) return null;
        return name.contains("-") ? name.substring(0, name.indexOf('-')) : name;
    }

    /** A getter is also read as a property in Kotlin, whether Java or Kotlin wrote it. */
    static void addMethod(Below out, String name, String descriptor, boolean varargs) {
        out.methods().add(name);
        if (descriptor.startsWith("()") || varargs && ONE_ARRAY.matcher(descriptor).matches()) out.bare().add(name);
        Matcher getter = GETTER.matcher(name);
        if (getter.matches() && descriptor.startsWith("()") && !descriptor.endsWith(")V")) {
            out.properties().add(uncapitalised(getter.group(1)));
        }
    }

    /**
     * Adds what a jar declares that can be named from outside: the types of each listed package
     * under its name, and the member types of each of those types under the name of the type. Each
     * of those types has its own set, empty where it has no member types: a version that has the
     * type without one of them must count against that one.
     */
    static void namedTypes(Path jar, Map<String, TreeSet<String>> out, Map<String, ClassFile> all)
            throws IOException {
        Map<String, ClassFile> classes = new TreeMap<>();
        try (ZipFile zip = new ZipFile(jar.toFile())) {
            for (ZipEntry entry : Collections.list(zip.entries())) {
                String name = entry.getName();
                if (!name.endsWith(".class") || name.startsWith("META-INF/") || name.endsWith("module-info.class")) {
                    continue;
                }
                ClassFile found = classFile(zip.getInputStream(entry).readAllBytes());
                if (found != null) classes.put(found.name(), found);
            }
        }
        all.putAll(classes);
        for (ClassFile type : classes.values()) {
            ClassFile top = type;
            boolean seen = type.seen();
            while (seen && !top.outer().isEmpty()) {
                top = classes.get(top.outer());
                seen = top != null && top.seen();
            }
            if (!seen || !type.simple().matches("[A-Za-z_]\\w*")) continue;
            int slash = top.name().lastIndexOf('/');
            if (slash < 0) continue;
            if (!FRAMEWORK_PACKAGES.contains(top.name().substring(0, slash).replace('/', '.'))) continue;
            String under = type.outer().isEmpty()
                    ? type.name().substring(0, slash).replace('/', '.')
                    : sourceName(classes, classes.get(type.outer()));
            out.computeIfAbsent(under, key -> new TreeSet<>()).add(type.simple());
            out.computeIfAbsent(sourceName(classes, type), key -> new TreeSet<>());
        }
    }

    static String sourceName(Map<String, ClassFile> classes, ClassFile type) {
        if (type.outer().isEmpty()) return type.name().replace('/', '.');
        return sourceName(classes, classes.get(type.outer())) + "." + type.simple();
    }

    /**
     * The jars of one version are one version of their packages. What every version that has a
     * package or a type declares under it is told as sure; what only some of them declare, apart.
     */
    static void writeFrameworks(List<Jar> jars, Path dir, Path file) throws Exception {
        Map<String, Map<String, TreeSet<String>>> versions = new TreeMap<>();
        Map<String, TreeSet<String>> read = new TreeMap<>();
        // By version, every class that its jars hold.
        Map<String, Map<String, ClassFile>> held = new TreeMap<>();
        for (Jar jar : jars) {
            if (!jar.kind().equals("types")) continue;
            namedTypes(
                    checked(jar, dir), versions.computeIfAbsent(jar.version(), key -> new TreeMap<>()),
                    held.computeIfAbsent(jar.version(), key -> new TreeMap<>()));
            read.computeIfAbsent(jar.artifact(), key -> new TreeSet<>()).add(jar.version());
        }
        Map<String, TreeSet<String>> any = new TreeMap<>();
        Map<String, TreeSet<String>> every = new TreeMap<>();
        for (Map<String, TreeSet<String>> version : versions.values()) {
            version.forEach((under, types) -> {
                any.computeIfAbsent(under, key -> new TreeSet<>()).addAll(types);
                every.computeIfAbsent(under, key -> new TreeSet<>(types)).retainAll(types);
            });
        }
        for (String name : FRAMEWORK_PACKAGES) {
            if (!any.containsKey(name)) throw new IOException("no jar declares " + name);
        }
        // A type that is not in every version that has its package is a member of none for sure.
        every.forEach((under, types) -> {
            int dot = under.lastIndexOf('.');
            if (FRAMEWORK_PACKAGES.contains(under)) return;
            if (!every.getOrDefault(under.substring(0, dot), new TreeSet<>()).contains(under.substring(dot + 1))) {
                types.clear();
            }
        });
        StringBuilder out = new StringBuilder();
        out.append("/// Read from the jars of\n");
        List<String> from = new ArrayList<>();
        read.forEach((artifact, found) -> from.add(artifact + " " + String.join(" and ", found) + ";"));
        for (String line : wrap(from, 110)) out.append("/// ").append(line).append('\n');
        out.append("pub fn framework_types() -> Vec<aleph.core.DeclaredTypes> {\n");
        out.append("    let out: Vec<aleph.core.DeclaredTypes> = []\n");
        any.forEach((under, types) -> {
            TreeSet<String> sure = every.get(under);
            TreeSet<String> some = new TreeSet<>(types);
            some.removeAll(sure);
            if (types.isEmpty()) return;
            out.append("    framework_declared(mut out, \"").append(under).append("\", ")
                    .append(list(sure, "    ")).append(", ").append(list(some, "    ")).append(")\n");
        });
        out.append("    out\n}\n");
        String text = between(Files.readString(file), "framework types", out.toString());
        Files.writeString(file, between(text, "framework answers", answering(held.values())));
    }

    /**
     * For each of the types that code takes over, every name that some version declares in it or in what is
     * above it. A row says that there is no other, so a type of which one version cannot be read in full,
     * with a supertype whose class file no jar of that version holds or with a companion, has none.
     */
    static String answering(Iterable<Map<String, ClassFile>> versions) {
        // By the member names, the types that have just these.
        Map<List<List<String>>, List<String>> rows = new LinkedHashMap<>();
        for (String under : ANSWERING_PACKAGES) {
            for (String simple : ANSWERING_TYPES) {
                String name = under.replace('.', '/') + "/" + simple;
                Below names = Below.none();
                boolean found = false;
                boolean whole = true;
                for (Map<String, ClassFile> classes : versions) {
                    if (!classes.containsKey(name)) continue;
                    found = true;
                    whole &= namesOf(name, classes, new TreeSet<>(), names);
                }
                if (!found) continue;
                if (whole) {
                    rows.computeIfAbsent(names.apart(), key -> new ArrayList<>()).add(under + "." + simple);
                } else {
                    System.out.println("no answers for " + under + "." + simple);
                }
            }
        }
        StringBuilder body = new StringBuilder();
        rows.forEach((names, types) -> {
            body.append("    framework_answering(\n        mut out,\n        kotlin,\n        ")
                    .append(list(types, "        "));
            for (List<String> held : names) body.append(",\n        ").append(list(held, "        "));
            body.append(",\n    )\n");
        });
        StringBuilder out = new StringBuilder();
        out.append("/// For each type of a framework that code takes over, the name of every method, field and member type\n"
                + "/// that it or a type above it has in some version read, the static ones included, and for Kotlin the\n"
                + "/// properties it reads for getters. A type that has no row is not known by its names. The lists of a row\n"
                + "/// are the methods, the fields and member types, those properties and the methods that take nothing.\n");
        out.append("pub fn framework_answers(kotlin: bool) -> Vec<aleph.core.Answers> {\n");
        out.append("    let out: Vec<aleph.core.Answers> = []\n");
        out.append(body);
        out.append("    out\n}\n");
        return out.toString();
    }

    /** Adds the names of a class and of all above it but `Object`; false where one of them cannot be read. */
    static boolean namesOf(String name, Map<String, ClassFile> classes, Set<String> seen, Below out) {
        if (name.equals("java/lang/Object") || !seen.add(name)) return true;
        ClassFile type = classes.get(name);
        if (type == null || type.companion()) return false;
        out.add(type.members());
        boolean whole = true;
        for (String up : type.ups()) whole &= namesOf(up, classes, seen, out);
        return whole;
    }

    // Reading the JDK this runs on, which is the pinned image's.

    static void writeJdk(Path file) throws Exception {
        Files.writeString(file, between(Files.readString(file), "the JDK", jdk()));
    }

    /** Whether code outside the JDK can name the type. */
    static boolean nameable(Class<?> type) {
        for (Class<?> at = type; at != null; at = at.getDeclaringClass()) {
            if (!Modifier.isPublic(at.getModifiers())) return false;
        }
        return type.getCanonicalName() != null
                && !type.isSynthetic()
                && type.getModule().isExported(type.getPackageName());
    }

    /** The public types of a package of `java.base`, member types with them, by their name in source. */
    static Map<String, Class<?>> jdkTypes(String name) throws Exception {
        Path dir = FileSystems.getFileSystem(URI.create("jrt:/"))
                .getPath("modules", "java.base", name.replace('.', '/'));
        List<String> files;
        try (Stream<Path> listed = Files.list(dir)) {
            files = listed.map(path -> path.getFileName().toString())
                    .filter(found -> found.endsWith(".class") && !found.contains("-"))
                    .sorted()
                    .toList();
        }
        Map<String, Class<?>> out = new TreeMap<>();
        for (String found : files) {
            Class<?> type = Class.forName(
                    name + "." + found.substring(0, found.length() - ".class".length()),
                    false,
                    ClassLoader.getPlatformClassLoader());
            if (nameable(type)) out.put(type.getCanonicalName(), type);
        }
        if (out.isEmpty()) throw new IOException("the JDK has no types in " + name);
        return out;
    }

    /** All that a type also is, the nearest first, without `Object`. */
    static List<Class<?>> supertypes(Class<?> type) {
        LinkedHashSet<Class<?>> seen = new LinkedHashSet<>();
        ArrayDeque<Class<?>> next = new ArrayDeque<>(List.of(type));
        while (!next.isEmpty()) {
            Class<?> at = next.remove();
            List<Class<?>> ups = new ArrayList<>();
            if (at.getSuperclass() != null) ups.add(at.getSuperclass());
            ups.addAll(List.of(at.getInterfaces()));
            for (Class<?> up : ups) {
                if (up != Object.class && seen.add(up)) next.add(up);
            }
        }
        return new ArrayList<>(seen);
    }

    /**
     * The member types that code below the type sees, by their simple name: those it declares, and
     * those it takes over that none nearer hides.
     */
    static Map<String, Class<?>> memberTypes(Class<?> type) {
        List<Class<?>> line = new ArrayList<>(List.of(type));
        line.addAll(supertypes(type));
        Map<String, Class<?>> out = new TreeMap<>();
        for (Class<?> at : line) {
            for (Class<?> member : at.getDeclaredClasses()) {
                int found = member.getModifiers();
                if (!member.isSynthetic() && (Modifier.isPublic(found) || Modifier.isProtected(found))) {
                    out.putIfAbsent(member.getSimpleName(), member);
                }
            }
        }
        return out;
    }

    /** The names a member type also goes by, through a type below the one that declares it. */
    static Map<Class<?>, TreeSet<String>> otherNames(List<Class<?>> types) {
        Map<Class<?>, TreeSet<String>> out = new LinkedHashMap<>();
        for (Class<?> type : types) {
            memberTypes(type).forEach((simple, member) -> {
                String through = type.getCanonicalName() + "." + simple;
                if (!through.equals(member.getCanonicalName())) {
                    out.computeIfAbsent(member, key -> new TreeSet<>()).add(through);
                }
            });
        }
        return out;
    }

    static boolean ofObject(Method method) {
        try {
            Object.class.getMethod(method.getName(), method.getParameterTypes());
            return true;
        } catch (NoSuchMethodException none) {
            return false;
        }
    }

    /**
     * Whether a function written in place may be one of the type: an interface with one abstract
     * method. Methods are told apart by name and number of parameters only, which takes more
     * interfaces for such a one rather than fewer.
     */
    static boolean mayBeFunction(Class<?> type) {
        if (!type.isInterface() || type.isSealed()) return false;
        TreeSet<String> wanted = new TreeSet<>();
        for (Method method : type.getMethods()) {
            if (!Modifier.isAbstract(method.getModifiers()) || method.isBridge() || ofObject(method)) continue;
            wanted.add(method.getName() + " " + method.getParameterCount());
        }
        return wanted.size() == 1;
    }

    /** Whether nothing but the type itself is one. */
    static boolean isFinal(Class<?> type) {
        return Modifier.isFinal(type.getModifiers()) || type.isEnum() || type.isRecord();
    }

    /**
     * Whether code outside the JDK can take the type over, by saying so or as every enum, record and
     * annotation does.
     */
    static boolean takenOver(Class<?> type) {
        if (type == Enum.class || type == Record.class) return true;
        if (type.isAnnotation() || type.isSealed() || isFinal(type)) return false;
        if (type.isInterface()) return true;
        for (Constructor<?> made : type.getDeclaredConstructors()) {
            if (seenBelow(made.getModifiers())) return true;
        }
        return false;
    }

    static boolean seenBelow(int modifiers) {
        return Modifier.isPublic(modifiers) || Modifier.isProtected(modifiers);
    }

    /**
     * The names of the methods and fields that code below the type reaches without saying where they
     * are. Those of `Object` are left to the list of what every value has.
     */
    static TreeSet<String> memberNames(Class<?> type) {
        List<Class<?>> line = new ArrayList<>(List.of(type));
        line.addAll(supertypes(type));
        TreeSet<String> out = new TreeSet<>();
        for (Class<?> at : line) {
            if (at == Object.class) continue;
            List<Member> members = new ArrayList<>(List.of(at.getDeclaredFields()));
            for (Method method : at.getDeclaredMethods()) {
                // A static method of an interface is not taken over.
                if (!at.isInterface() || !Modifier.isStatic(method.getModifiers())) members.add(method);
            }
            for (Member member : members) {
                if (!member.isSynthetic() && seenBelow(member.getModifiers())) out.add(member.getName());
            }
        }
        return out;
    }

    /** What every value has, as the calls a subtype of nothing else makes. */
    static TreeSet<String> objectNames() {
        TreeSet<String> out = new TreeSet<>();
        for (Method method : Object.class.getDeclaredMethods()) {
            if (seenBelow(method.getModifiers())) out.add(method.getName());
        }
        return out;
    }

    /** The lines of the words as a list in Blood, on one line where there is only one. */
    static String list(Iterable<String> words, String indent) {
        List<String> lines = wrap(words, 100);
        if (lines.size() < 2) return "[" + (lines.isEmpty() ? "" : '"' + lines.get(0) + '"') + "]";
        StringBuilder out = new StringBuilder("[\n");
        for (String line : lines) out.append(indent).append("    \"").append(line).append("\",\n");
        return out.append(indent).append(']').toString();
    }

    static void declaring(StringBuilder out, String under, Iterable<String> names) {
        out.append("    jdk_declared(mut out, \"").append(under).append("\", ")
                .append(list(names, "    ")).append(")\n");
    }

    /** The member types of one type, where it has any. */
    static void members(StringBuilder out, Class<?> type) {
        Set<String> inside = memberTypes(type).keySet();
        if (!inside.isEmpty()) declaring(out, type.getCanonicalName(), inside);
    }

    /** One call of `helper` for each line of the words, which are under one name. */
    static void words(StringBuilder out, String helper, String under, List<String> words) {
        for (String line : wrap(words, 100)) {
            out.append("    ").append(helper).append("(mut out, \"").append(under).append("\", \"")
                    .append(line).append("\")\n");
        }
    }

    static void function(StringBuilder out, String doc, String name, String of, CharSequence body) {
        out.append(doc);
        out.append("priv fn ").append(name).append("() -> Vec<").append(of).append("> {\n");
        out.append("    let out: Vec<").append(of).append("> = []\n");
        out.append(body);
        out.append("    out\n}\n");
    }

    static String jdk() throws Exception {
        StringBuilder lang = new StringBuilder();
        StringBuilder closed = new StringBuilder();
        StringBuilder last = new StringBuilder();
        StringBuilder members = new StringBuilder();
        StringBuilder wider = new StringBuilder();
        StringBuilder declared = new StringBuilder();
        // By the member names, the types that have just these.
        Map<List<String>, List<String>> answering = new LinkedHashMap<>();
        Map<String, Class<?>> open = new TreeMap<>();
        List<String> parts = new ArrayList<>();
        Map<String, Map<String, Class<?>>> packages = new LinkedHashMap<>();
        for (String name : JDK_PACKAGES) packages.put(name, jdkTypes(name));
        Map<Class<?>, TreeSet<String>> otherNames = otherNames(
                packages.values().stream().flatMap(types -> types.values().stream()).toList());
        for (Map.Entry<String, Map<String, Class<?>>> found : packages.entrySet()) {
            String name = found.getKey();
            Map<String, Class<?>> types = found.getValue();
            List<String> top = new ArrayList<>();
            List<String> alone = new ArrayList<>();
            List<String> ended = new ArrayList<>();
            StringBuilder rows = new StringBuilder();
            for (Map.Entry<String, Class<?>> entry : types.entrySet()) {
                String full = entry.getKey();
                String within = full.substring(name.length() + 1);
                Class<?> type = entry.getValue();
                if (type.getDeclaringClass() == null) top.add(within);
                members(members, type);
                if (takenOver(type)) open.put(full, type);
                // No value in a signature is an annotation.
                if (type.isAnnotation()) continue;
                // `Object` stays out, as a function written in place is one.
                if (!mayBeFunction(type) && type != Object.class) alone.add(within);
                if (isFinal(type)) ended.add(within);
                List<Class<?>> ups = supertypes(type).stream().filter(Generate::nameable).toList();
                List<String> also = new ArrayList<>(ups.stream().map(Class::getCanonicalName).toList());
                // What is final is told apart from every declared type that its row does not name.
                if (isFinal(type)) {
                    for (Class<?> up : ups) also.addAll(otherNames.getOrDefault(up, new TreeSet<>()));
                }
                if (!also.isEmpty()) {
                    rows.append("    jdk_row(mut out, \"").append(full).append(' ')
                            .append(String.join(" ", also)).append("\")\n");
                }
            }
            if (name.equals("java.lang")) words(lang, "jdk_named", name, top);
            declaring(declared, name, top);
            words(closed, "jdk_words", name, alone);
            words(last, "jdk_words", name, ended);
            String part = "jdk_wider_" + name.replace('.', '_');
            parts.add(part);
            wider.append("\npriv fn ").append(part).append("(mut out: Vec<aleph.core.Wider>) {\n")
                    .append(rows).append("}\n");
        }

        for (String full : JDK_TAKEN_OVER) {
            Class<?> type = Class.forName(full, false, ClassLoader.getPlatformClassLoader());
            if (!takenOver(type) || JDK_PACKAGES.contains(type.getPackageName())) {
                throw new IOException(full + " does not belong in the list of types taken over");
            }
            members(members, type);
            open.put(full, type);
        }
        open.forEach((full, type) -> answering
                .computeIfAbsent(List.copyOf(memberNames(type)), key -> new ArrayList<>())
                .add(full));
        // A type taken over that has no member type is told to have none. Without the row, a type
        // named below it could be one it brought, and no name of an outer type would be certain.
        open.forEach((full, type) -> {
            if (memberTypes(type).isEmpty()) declaring(members, full, List.of());
        });

        StringBuilder out = new StringBuilder();
        out.append("// Java ").append(Runtime.version()).append(", of the packages ")
                .append(String.join(", ", JDK_PACKAGES)).append(".\n\n");
        function(out, "/// The types that need no import: the public top-level types of `java.lang`.\n",
                "jdk_lang_types", "aleph.core.Named", lang);
        out.append('\n');
        function(out, "/// The types of the listed packages whose supertypes `jdk_wider` holds in full and that a function\n"
                        + "/// written in place never is: two different ones never match beyond what is listed there. Classes,\n"
                        + "/// final or not, and interfaces that have no abstract method or several. `java.lang.Object` is\n"
                        + "/// not among them: a function written in place is one.\n",
                "jdk_closed", "str", closed);
        out.append('\n');
        function(out, "/// Those of them that nothing else is: final classes, records and enums.\n",
                "jdk_final_types", "str", last);
        out.append('\n');
        function(out, "/// The public types that each listed package declares. Among `declares`, they also make such a name\n"
                        + "/// certain under an import of the package on demand.\n",
                "jdk_package_types", "aleph.core.DeclaredTypes", declared);
        out.append('\n');
        function(out, "/// The member types that code below a type sees, declared there or taken over, under that type's\n"
                        + "/// name: for the types of the listed packages and for those that are commonly taken over. A type\n"
                        + "/// that may be taken over and has none has a row without names.\n",
                "jdk_member_types", "aleph.core.DeclaredTypes", members);
        out.append('\n');
        StringBuilder onAny = new StringBuilder();
        words(onAny, "jdk_named", "java.lang.Object", new ArrayList<>(objectNames()));
        function(out, "/// The methods of `java.lang.Object`, which every value has. The rows of `jdk_answers` leave\n"
                        + "/// them out, so the library that takes those rows has these as what every value answers to.\n",
                "jdk_on_any", "aleph.core.Named", onAny);
        out.append('\n');
        StringBuilder answers = new StringBuilder();
        answering.forEach((names, types) -> answers.append("    jdk_answering(\n        mut out,\n        ")
                .append(list(types, "        ")).append(",\n        ")
                .append(list(names, "        ")).append(",\n    )\n"));
        function(out, "/// For each type that code outside the JDK may take over, every method and field name that code\n"
                        + "/// below it reaches without saying where it is, but for those of `Object`. Types with the same\n"
                        + "/// names are written together. A type that has no row is not known by its names.\n",
                "jdk_answers", "aleph.core.Answers", answers);
        out.append('\n');
        StringBuilder calls = new StringBuilder();
        for (String part : parts) calls.append("    ").append(part).append("(mut out)\n");
        function(out, "/// All that each type of the listed packages also is, `java.lang.Object` apart. A type with no row\n"
                        + "/// is nothing else.\n",
                "jdk_wider", "aleph.core.Wider", calls);
        out.append(wider);
        return out.toString();
    }
}
