# Fails unless the input is a whole, well-formed aleph-syntax stream (.claude/docs/syntax-format.md).
# This is the check of its form. A reader has more to check: "What a reader checks" there.
BEGIN { FS = "\t"; section = "header" }

function bad(why) {
    printf "line %d: %s\n", NR, why > "/dev/stderr"
    failed = 1
    exit 1
}
function number(value) { return value ~ /^[0-9]+$/ }

length($0) > 4096 { bad("a line too long") }
NR == 1 { if ($1 != "H" || $2 != "aleph-syntax" || $3 != "1" || NF != 5) bad("not a header"); next }
section == "header" && $1 == "S" {
    if (NF != 4 || !number($2) || ($3 != "0" && $3 != "1") || ($2 in symbol)) bad("bad symbol")
    symbol[$2] = 1
    next
}
section == "header" && $1 == "D" { if (NF != 3 || !number($2) || ($2 in field)) bad("bad field"); field[$2] = 1; next }
section == "header" && $1 == "R" { if (NF != 1) bad("bad R"); section = "between"; next }
section == "between" && $1 == "F" {
    if (NF != 3 || !number($2) || !number($3)) bad("bad F")
    if ($2 in ids) bad("a file id twice")
    ids[$2] = 1
    id = $2; bytes = $3 + 0; nodes = 0; errors = 0; depth = -1; section = "file"; files++
    split("", upto)
    next
}
section == "file" && $1 == "N" {
    if (NF != 7 || length($0) > 127) bad("bad N")
    for (i = 2; i <= 7; i++) if (!number($i)) bad("not a number")
    if (nodes == 0 ? $2 != 0 : ($2 < 1 || $2 > depth + 1)) bad("depth out of order")
    if (!($3 in symbol)) bad("unknown symbol " $3)
    if ($4 != "0" && !($4 in field)) bad("unknown field " $4)
    if ($5 + 0 > $6 + 0 || $6 + 0 > bytes) bad("offsets outside the file")
    if ($7 + 0 > 7) bad("unknown flag")
    if (int($7 / 2) % 2 == 1 && $5 + 0 != $6 + 0) bad("a missing node covers text")
    if (nodes > 0 && ($5 + 0 < taken[$2 - 1] || $6 + 0 > ends[$2 - 1])) bad("outside its parent or before its sibling")
    if (nodes > 0) taken[$2 - 1] = $6 + 0
    ends[$2 + 0] = $6 + 0
    taken[$2 + 0] = $5 + 0
    depth = $2 + 0; nodes++
    # A child lies inside its parent; a node starts where its sibling before ended, or later. `upto`
    # holds, for each depth, where the latest node there ended, while its parent is the latest above.
    if (depth > 0 && ($5 + 0 < starts[depth - 1] || $6 + 0 > ends[depth - 1])) bad("a child outside its parent")
    if ((depth in upto) && $5 + 0 < upto[depth]) bad("siblings out of order")
    starts[depth] = $5 + 0; ends[depth] = $6 + 0; upto[depth] = $6 + 0
    delete upto[depth + 1]
    if ($7 % 4 != 0) errors++
    next
}
section == "file" && $1 == "E" {
    if (NF != 5 || $2 != id) bad("E does not close its F")
    if ($3 == "ok" || $3 == "errors") {
        if (nodes == 0 || $4 != nodes || $5 != errors) bad("counts differ from the nodes")
        if ($3 == "ok" && errors > 0) bad("ok with error nodes")
    } else if ($3 ~ /^(too_large|timeout|too_deep|too_many_nodes|unreadable)$/) {
        if (nodes != 0 || $4 != 0 || $5 != 0) bad("a discarded file has nodes")
    } else bad("unknown status " $3)
    if ($3 == "unreadable" && bytes != 0) bad("an unreadable file with a size")
    section = "between"
    next
}
section == "between" && $1 == "Z" { if (NF != 2 || $2 != files + 0) bad("wrong file count"); section = "end"; next }
{ bad("unexpected line") }
END { if (!failed && section != "end") { print "the stream has no Z line" > "/dev/stderr"; exit 1 } }
