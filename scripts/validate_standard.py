#!/usr/bin/env python3
"""Validate a project against the Project Source-of-Truth Standard.

Usage: python3 scripts/validate_standard.py [root] [--budget N] [--strict]
       python3 scripts/validate_standard.py [root] --baseline {write,prune}

Errors fail the run (exit 1). Warnings do not. --strict also fails on unfilled
template placeholders, for use once a project has filled its files in.
Output is one line per finding, errors last, then a one-line summary; nothing
else, so a hook or CI job can pass it to an agent verbatim. Each error line
ends with its check code in brackets, e.g. `[links]`.

An optional committed `.the-guide-baseline` lists known errors as debt, one
`<code>TAB<path>TAB<key>` line per occurrence (`#` and blank lines ignored; a
line without its trailing TAB has an empty key). Listed errors print as
`debt    ...` and don't fail the run; a listed error that no longer occurs
fails as `baseline-stale`. `stamp` and `baseline-*` errors are never debt.
`--baseline write` creates the file from today's errors; `--baseline prune`
deletes the lines that no longer occur. Each prints one JSON object. Without
PyYAML, `rules-yaml` and `context-yaml` debt is never reported stale, and
`--baseline write` refuses (exit 2) when rules or context files exist.

Checked: AGENTS.md budget and CLAUDE.md shim; PRODUCT.md present (unless the
stamp says size docs); links and @imports resolve; IDs defined once and
referenced only where defined; docs/rules/*.yaml schema, and no prose rules
(docs/rules/*.md); PRODUCT.md section 7 map; decision-record status and index;
legacy decision filenames, and records in workspace packages' docs/decisions/
unless the stamp says `decisions: package`, which instead checks each package
folder against its own index and each number once across all folders; the
Code Review bridge (AGENTS.md section <-> REVIEW.md, context.yaml);
context.yaml schema; CHANGELOG.md layout when present; the .the-guide stamp;
undistilled working docs (warns once with count and oldest date).

Stdlib only, except that full checking of docs/rules/*.yaml needs PyYAML
(pip install pyyaml). Without it, rules files get a reduced regex check.
"""
import argparse
import datetime
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

PREFIXES = "U|G|NG|C|SD|BR|K|CH|Q|BD|TC|F|GO|R"
# Plain IDs (G1, K2) in PRODUCT.md/ARCHITECTURE.md; domain-scoped IDs
# (BR-billing-3, SD-billing-1) in docs/rules/<domain>.yaml.
ID_TOKEN = rf"(?:{PREFIXES})(?:-[a-z][a-z0-9_]*)?-?\d+"
ID_REF = re.compile(rf"\b{ID_TOKEN}\b")
DEF_TABLE = re.compile(rf"^\|\s*({ID_TOKEN})\s*\|")
DEF_BULLET = re.compile(rf"^\s*-\s+({ID_TOKEN})(?=[:\s(])")
LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")
SCHEME = re.compile(r'^[A-Za-z][A-Za-z0-9+.-]*:')
IMPORT = re.compile(r"^@(\S+)\s*$")
LINE_CITE = re.compile(
    r"\b[\w./-]+\.(?:py|js|ts|tsx|jsx|go|rs|java|rb|php|cs|swift|kt|md):\d+\b|#L\d+\b")
# A placeholder is `<name>` outside URL/path/generic positions, or a date field left as YYYY-MM-DD.
PLACEHOLDER = re.compile(r"(?<![=?&/\w])<[A-Za-z/][^<>\n]*>|:\s*YYYY-MM-DD\s*(?:#.*)?$")
HTML_TAG = re.compile(r'</?(?:details|summary|br|hr|kbd|sub|sup|img|a|b|i|em|strong|code|pre|div|span|p|'
                      r'table|thead|tbody|tr|td|th|ul|ol|li|picture|source|video)(?=[\s/>])[^<>\n]*>', re.I)
INFERRED = "(inferred, not verified)"
RESOLUTIONS = {"unique", "first", "priority", "collect"}
PRIORITIES = {"must", "should"}
DOMAIN = re.compile(r"^[a-z][a-z0-9_]*$")
STATUSES = {"proposed", "accepted", "rejected", "superseded", "deprecated"}
ADR_NAME = re.compile(r'^\d{4}-(?!\d{2}-\d{2}-).+\.md$')
LEGACY_ADR_NAME = re.compile(r'^(?:\d{4}-\d{2}-\d{2}-|\d{1,3}-).+\.md$')
SERIES_NAME = re.compile(r'^\d{1,4}-.*\.md$')  # any numbered record name, for the shared series
LEGACY_ADR_MSG = "legacy decision filename; rename to NNNN-<slug>.md"
REVIEW_HEADING = re.compile(r"^##\s+(?:\d+\.\s*)?Code Review", re.M)
OPTIONAL_TARGETS = {"DESIGN.md", "context.yaml", "CHANGELOG.md", "REVIEW.md"}
SCAN_NAMES = {"AGENTS.md", "CLAUDE.md", "PRODUCT.md", "DESIGN.md", "ARCHITECTURE.md",
              "REVIEW.md", "CHANGELOG.md"}
SCAN_DIRS = ("decisions", "rules", "guides", "reviews")
SKIP_DIRS = {"node_modules", "venv", ".venv", "dist", "build", "vendor"}
# A workspace pattern names a package only where one of these manifests exists.
STACK_MARKERS = [
    ("node", ["package.json"]),
    ("python", ["pyproject.toml", "requirements.txt", "setup.py", "Pipfile"]),
    ("go", ["go.mod"]),
    ("rust", ["Cargo.toml"]),
    ("jvm", ["pom.xml", "build.gradle", "build.gradle.kts"]),
    ("ruby", ["Gemfile"]),
    ("php", ["composer.json"]),
]
STAMP_FILE = ".the-guide"
BASELINE_FILE = ".the-guide-baseline"
YAML_CODES = {"rules-yaml", "context-yaml"}  # reduced or skipped without PyYAML
STAMP = re.compile(r"^\d+\.\d+\.\d+$")
SIZES = {"small", "software", "monorepo", "docs"}
STAMP_DEFAULTS = {"decisions": "root", "strict": "false", "budget": "100"}
STAMP_CHOICES = {"size": SIZES, "decisions": {"root", "package"}, "strict": {"true", "false"}}
STAMP_SETTING = re.compile(r"^([A-Za-z_][\w-]*):\s*(\S+)$")
POSITIVE_INT = re.compile(r"^[1-9]\d*$")
REPO_SLUG = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
CONTEXT_KEYS = {"name", "repo", "paths", "exclude", "entry", "why", "search"}
SEMVER_CORE = r"(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)"
VERSION_HEADING = re.compile(rf"^## \[({SEMVER_CORE})\] - (\d{{4}}-\d{{2}}-\d{{2}})$")
CHANGELOG_SUBSECTIONS = {"Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"}
LINK_REF = re.compile(r"^\[[^\]]+\]:\s*\S+")
TOML_TABLE = re.compile(r"^\s*\[\s*([A-Za-z0-9_.-]+)\s*\](?:\s*#.*)?$")
TOML_VERSION = re.compile(r'^\s*version\s*=\s*["\']([^"\']+)["\']')

errors, warnings = [], []


def yaml_list(text: str, key: str) -> list[str]:
    """Items of a top-level block or single-line scalar list, without a YAML parser."""
    items, inside = [], False
    for line in text.splitlines():
        if re.match(rf"^{re.escape(key)}\s*:\s*(?:#.*)?$", line):
            inside = True
        elif (m := re.match(rf"^{re.escape(key)}\s*:\s*\[(.*)\](?:\s+#.*)?\s*$", line)):
            items.extend(re.findall(r"""\s*('[^']*'|"[^"]*"|[^,]+)\s*(?:,|$)""", m.group(1)))
        elif inside:
            m = re.match(r'''^\s+-\s+('[^']*'|"[^"]*"|\S.*?)(?:\s+#.*)?\s*$''', line)
            if m:
                if not m.group(1).startswith("#"):
                    items.append(m.group(1))
            elif line.strip() and not line.lstrip().startswith("#"):
                break
    return items


def err(f, msg, code, key):
    """Record an error; (code, path, key) identifies it independently of line numbers."""
    errors.append((code, Path(f).as_posix(), key, msg))


def warn(f, msg):
    warnings.append(f"warning {f}: {msg}")


def body_lines(text):
    """Yield (lineno, line) outside fenced code blocks."""
    fence = False
    for i, line in enumerate(text.splitlines(), 1):
        if line.lstrip().startswith("```"):
            fence = not fence
        elif not fence:
            yield i, line


def front_matter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    fm = {}
    if m:
        for line in m.group(1).splitlines():
            if ":" in line and not line.startswith((" ", "#", "-")):
                k, v = line.split(":", 1)
                fm[k.strip()] = v.split("#")[0].strip()
    return fm


def walk_docs(root, ddirs=None):
    found = []
    decisions = {str(d) for d in (decision_dirs(root) if ddirs is None else ddirs)}
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if not x.startswith(".") and x not in SKIP_DIRS]
        rel = Path(d).relative_to(root)
        for f in files:
            in_docs = rel.parts[:1] == ("docs",) and any(
                p in SCAN_DIRS for p in rel.parts[1:2])
            is_rules_yaml = rel.parts[:2] == ("docs", "rules") and f.endswith((".yaml", ".yml"))
            p = Path(d) / f
            if f.endswith(".md") and (f in SCAN_NAMES or in_docs or d in decisions):
                if not is_work_doc(root, p):
                    found.append(p)
            elif is_rules_yaml:
                found.append(p)
    return sorted(found)


def is_template(p):
    return "template" in p.name.lower()


def check_links(root, files):
    for p in files:
        if p.suffix != ".md":
            continue
        rel = p.relative_to(root)
        text = p.read_text(encoding="utf-8")
        for n, line in body_lines(text):
            targets = [(m, "link") for m in LINK.findall(line)]
            im = IMPORT.match(line.strip())
            if im:
                targets.append((im.group(1), "import"))
            for t, kind in targets:
                if t.startswith("#") or SCHEME.match(t):
                    continue
                try:
                    missing = not (p.parent / t.split("#")[0]).resolve().exists()
                except OSError:
                    missing = True
                if missing:
                    display = t if len(t) <= 80 else t[:77] + "..."
                    msg = f"line {n}: {kind} target not found: {display}"
                    if Path(t).name in OPTIONAL_TARGETS and kind == "link":
                        warn(rel, msg + " (optional file; remove the row if unused)")
                    else:
                        err(rel, msg, "links", t)
            if LINE_CITE.search(line):
                warn(rel, f"line {n}: cite code by path#symbol in docs, not line number "
                          "(review bots anchor comments to lines; that is posting, not citation)")


def parse_ids(root, files):
    defined, where = set(), {}
    for p in files:
        for n, line in body_lines(p.read_text(encoding="utf-8")):
            m = DEF_TABLE.match(line) or DEF_BULLET.match(line)
            if m:
                i = m.group(1)
                if i in where:
                    err(p.relative_to(root), f"line {n}: duplicate ID {i} (also in {where[i]})", "ids", i)
                where[i] = f"{p.name}:{n}"
                defined.add(i)
    return defined


def check_ids(root, files, rules_ids):
    id_files = [p for p in files if p.name in {"PRODUCT.md", "ARCHITECTURE.md"}]
    defined = parse_ids(root, id_files) | rules_ids
    ref_files = id_files + [p for p in files if p.parent.name == "decisions"
                            and p.suffix == ".md" and p.name != "README.md"
                            and not is_template(p)]
    for p in ref_files:
        for n, line in body_lines(p.read_text(encoding="utf-8")):
            if DEF_TABLE.match(line) or DEF_BULLET.match(line):
                refs = ID_REF.findall(line)[1:]
            else:
                refs = ID_REF.findall(line)
            for r in refs:
                if r not in defined:
                    err(p.relative_to(root), f"line {n}: reference to undefined ID {r}", "ids", r)
    return defined


def _item_id(lines, n):
    """ID of the YAML list item that directly encloses key line n, or None."""
    col = len(lines[n]) - len(lines[n].lstrip(" -"))
    start = None
    for j in range(n, -1, -1):
        line = lines[j]
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        dash = re.match(r"^\s*-\s+", line)
        if dash and dash.end() == col:
            start = j
            break
        if dash and dash.end() < col or not dash and len(line) - len(line.lstrip()) < col:
            return None
    if start is None:
        return None
    for k in range(start, len(lines)):
        line = lines[k]
        if k > start and line.strip() and not line.lstrip().startswith("#") \
                and len(line) - len(line.lstrip()) < col:
            return None
        m = re.match(r"^[\s-]*id:\s*([A-Za-z0-9-]+)", line)
        if m and len(line) - len(line.lstrip(" -")) == col:
            return m.group(1)
    return None


def _rules_regex_fallback(root, p, text):
    """Reduced check when PyYAML is missing: IDs, resolutions, priorities."""
    rel = p.relative_to(root)
    lines = text.splitlines()
    ids = re.findall(r"^\s*-\s*id:\s*([A-Za-z0-9-]+)", text, re.M)
    for i in ids:
        if not re.match(rf"^(SD|BR)-[a-z][a-z0-9_]*-\d+$", i):
            err(rel, f"id {i} must look like SD-<domain>-N or BR-<domain>-N", "rules-yaml", i)
    for name, allowed in (("resolution", RESOLUTIONS), ("priority", PRIORITIES)):
        for m in re.finditer(rf"^\s*{name}:\s*(\S+)", text, re.M):
            if m.group(1) not in allowed:
                msg = f"{name} {m.group(1)!r} must be one of {sorted(allowed)}"
                err(rel, msg, "rules-yaml", _item_id(lines, text.count("\n", 0, m.start())) or msg)
    return set(ids)


def _yaml_error_key(e):
    """Parser error text without source marks or input excerpts."""
    parts = [x for x in (getattr(e, "context", None), getattr(e, "problem", None)) if x]
    return " ".join(parts) or re.sub(r'\s*(?:in "[^"]*", )?line \d+, column \d+', "",
                                     str(e).splitlines()[0]).strip()


def rules_files(files):
    """docs/rules/<domain>.yaml files among the scanned docs, templates excluded."""
    return [p for p in files if p.suffix in (".yaml", ".yml")
            and p.parent.name == "rules" and not is_template(p)]


def check_rules_yaml(root, files):
    """Validate docs/rules/<domain>.yaml against the TEMPLATE schema.

    Returns the set of SD/BR ids defined, so Markdown files can reference them.
    """
    defined = set()
    for p in files:
        if p.suffix == ".md" and p.parent == root / "docs" / "rules" and p.name != "README.md":
            err(p.relative_to(root), "business rules written as prose; "
                                     "convert them to docs/rules/<domain>.yaml", "rules-prose", "")
    for p in rules_files(files):
        rel = p.relative_to(root)
        text = p.read_text(encoding="utf-8")
        if yaml is None:
            warn(rel, "PyYAML not installed; reduced check only (pip install pyyaml)")
            defined |= _rules_regex_fallback(root, p, text)
            continue
        try:
            doc = yaml.safe_load(text) or {}
        except yaml.YAMLError as e:  # type: ignore[attr-defined]
            err(rel, f"YAML parse error: {str(e).splitlines()[0]}", "rules-yaml", _yaml_error_key(e))
            continue

        def bad(msg, i=None):
            err(rel, msg, "rules-yaml", str(i) if i not in (None, "") else msg)

        if not isinstance(doc, dict):
            bad("top level must be a mapping")
            continue
        domain = str(doc.get("domain", ""))
        if not DOMAIN.match(domain):
            bad(f"domain {domain!r} must be lowercase letters, digits, underscore")
        if p.stem != domain:
            bad(f"file name should be {domain}.yaml to match domain")
        for key in ("owner", "system_of_record", "last_reviewed"):
            if not doc.get(key):
                warn(rel, f"missing {key}")
        decisions = doc.get("decisions") or []
        rules = doc.get("rules") or []
        if not isinstance(decisions, list) or not isinstance(rules, list):
            bad("decisions and rules must be lists")
            continue
        local, sd_ids = {}, set()

        def define(i, what):
            if not isinstance(i, str) or not re.match(
                    rf"^{what}-{re.escape(domain)}-\d+$", i):
                bad(f"{what} id {i!r} must look like {what}-{domain}-N", i)
                return
            if i in local or i in defined:
                bad(f"duplicate id {i}", i)
            local[i] = True
            defined.add(i)

        for d in decisions:
            if not isinstance(d, dict):
                bad(f"decision entry is not a mapping: {d!r}")
                continue
            i = d.get("id")
            define(i, "SD")
            sd_ids.add(i)
            for key in ("decision", "inputs", "outcomes", "resolution", "default"):
                if key not in d or d[key] in (None, "", []):
                    bad(f"{i}: missing {key}", i)
            if d.get("resolution") not in RESOLUTIONS:
                bad(f"{i}: resolution must be one of {sorted(RESOLUTIONS)}", i)
            outs = d.get("outcomes") or []
            if isinstance(outs, list) and d.get("default") not in (None, "") \
                    and d["default"] not in outs and not str(d["default"]).startswith("<"):
                warn(rel, f"{i}: default {d['default']!r} is not one of outcomes {outs}")
        for d in decisions:
            if isinstance(d, dict):
                for dep in d.get("depends_on") or []:
                    if dep not in sd_ids:
                        bad(f"{d.get('id')}: depends_on {dep} is not defined here", d.get("id"))
        for r in rules:
            if not isinstance(r, dict):
                bad(f"rule entry is not a mapping: {r!r}")
                continue
            i = r.get("id")
            define(i, "BR")
            for key in ("rule", "example", "source", "priority"):
                if key not in r or r[key] in (None, ""):
                    bad(f"{i}: missing {key}", i)
            dec = r.get("decision")
            if dec not in (None, "", "—") and dec not in sd_ids:
                bad(f"{i}: decision {dec} is not defined in this file", i)
            if r.get("priority") not in PRIORITIES:
                bad(f"{i}: priority must be one of {sorted(PRIORITIES)}", i)
            ex = r.get("example")
            if isinstance(ex, dict) and not (ex.get("given") and ex.get("expect")):
                bad(f"{i}: example needs given and expect", i)
            elif ex is not None and not isinstance(ex, dict):
                bad(f"{i}: example must be a mapping with given and expect", i)
            ev = r.get("evidence")
            if isinstance(ev, str) and LINE_CITE.search(ev):
                warn(rel, f"{i}: cite evidence by path#symbol, not line number")
            sup = r.get("supersedes")
            if sup and sup not in local:
                warn(rel, f"{i}: supersedes {sup}, which is not in this file")
    return defined


def check_rules_map(root):
    """PRODUCT.md §7 rules-file references must exist; rules files should be mapped."""
    prod = root / "PRODUCT.md"
    text = prod.read_text(encoding="utf-8") if prod.exists() else ""
    referenced = set()
    for m in re.finditer(r"`(docs/rules/[^`<>]+\.ya?ml)`", text):
        referenced.add(m.group(1))
        if "TEMPLATE" in m.group(1):
            continue
        if not (root / m.group(1)).exists():
            err("PRODUCT.md", f"rules file {m.group(1)} is referenced but does not exist",
                "rules-map", Path(m.group(1)).stem)
    rdir = root / "docs" / "rules"
    if rdir.is_dir():
        for p in sorted(rdir.glob("*.y*ml")):
            if is_template(p):
                continue
            rel = p.relative_to(root).as_posix()
            if rel not in referenced:
                warn(rel, "not listed in PRODUCT.md §7 map")


def decision_dirs(root):
    """The root docs/decisions folder when present, then, only with `decisions: package` on the
    stamp, the workspace packages' docs/decisions folders."""
    ddir = root / "docs" / "decisions"
    dirs = [ddir] if ddir.is_dir() else []
    if stamp_fields(root).get("decisions") == "package":
        dirs += package_decision_dirs(root)
    return dirs


def decision_series(root, ddirs=None):
    """Numbered record files directly in decision_dirs, in folder then name order; templates
    excluded. Legacy and short prefixes (`14-.md`) count, so no number is reused."""
    return [p for d in (decision_dirs(root) if ddirs is None else ddirs)
            for p in sorted(d.glob("[0-9]*-*.md"))
            if SERIES_NAME.match(p.name) and p.is_file() and not is_template(p)]


def check_adrs(root, files, ddirs):
    package_decisions = stamp_fields(root).get("decisions") == "package"
    series = decision_series(root, ddirs)
    # One table across folders: the series is shared, so a number names one record repo-wide.
    seen = {} if package_decisions else None
    for ddir in ddirs:
        check_decision_dir(root, ddir, [p for p in series if p.parent == ddir], seen)
    if package_decisions:
        return
    # Without `decisions: package` a package's records are legacy: they belong in docs/decisions/.
    for d in package_decision_dirs(root):
        for p in sorted(d.glob("*.md")):
            if p.name == "README.md" or is_template(p):
                continue
            msg = LEGACY_ADR_MSG if LEGACY_ADR_NAME.match(p.name) else (
                f"package decision record, but {STAMP_FILE} does not set `decisions: package`; "
                "move it to docs/decisions/")
            err(p.relative_to(root), msg, "legacy-decisions", p.name)


def check_decision_dir(root, ddir, records, seen):
    """Check one folder's records against its own README index; `seen` (number -> first record)
    is shared across folders, or None when duplicate numbers are not checked."""
    rel_dir = ddir.relative_to(root).as_posix()
    readme = ddir / "README.md"
    text = readme.read_text(encoding="utf-8") if readme.exists() else ""
    # Only the Index section counts, so a passing mention elsewhere cannot hide a gap.
    index = text.split("## Index", 1)[1] if "## Index" in text else ""
    if not readme.exists():
        err(rel_dir, "README.md (index and status rules) is missing", "decisions", "")
    for p in records:
        if LEGACY_ADR_NAME.match(p.name):
            err(p.relative_to(root), LEGACY_ADR_MSG, "legacy-decisions", p.name)
            continue
        if not ADR_NAME.match(p.name):
            continue
        fm = front_matter(p.read_text(encoding="utf-8"))
        number = p.name[:4]
        adr = "ADR-" + number
        rel = p.relative_to(root)
        if seen is not None:
            if number in seen:
                err(rel, f"duplicate decision number {number} (also in {seen[number]})", "decisions", number)
            else:
                seen[number] = rel.as_posix()
        if fm.get("status") not in STATUSES:
            err(rel, f"status must be one of {sorted(STATUSES)}", "decisions", adr)
        if fm.get("status") == "superseded" and not fm.get("superseded_by"):
            err(rel, "superseded record needs superseded_by", "decisions", adr)
        if adr not in index and p.name not in index:
            err(rel, f"not listed in {rel_dir}/README.md index ({adr})", "decisions", "")


def stamp_lines(root):
    """Nonempty, non-comment lines of .the-guide (the first is the version), or [] when absent."""
    p = root / STAMP_FILE
    if not p.exists():
        return []
    lines = [x.strip() for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]
    return lines[:1] + [x for x in lines[1:] if not x.startswith("#")]


def stamp_fields(root):
    """Settings after the version line; malformed lines are skipped (check_stamp reports them)."""
    return dict(m.groups() for m in map(STAMP_SETTING.match, stamp_lines(root)[1:]) if m)


def read_stamp(root):
    """Return (version, size) from .the-guide, or (None, None) when absent/invalid."""
    lines = stamp_lines(root)
    version = lines[0] if lines and STAMP.match(lines[0]) else None
    return version, stamp_fields(root).get("size")


def stamp_settings(root, budget, strict):
    """Effective settings: CLI --budget overrides the stamp; --strict forces strict."""
    fields = {**STAMP_DEFAULTS, **stamp_fields(root)}
    if budget is None:
        budget = int(fields["budget"]) if POSITIVE_INT.match(fields["budget"]) else 100
    return {**fields, "budget": budget, "strict": strict or fields["strict"] == "true"}


def check_basics(root, budget, size):
    agents = root / "AGENTS.md"
    if not agents.exists():
        err("AGENTS.md", "missing (core file)", "core-files", "AGENTS.md")
    else:
        n = len(agents.read_text(encoding="utf-8").splitlines())
        if n > int(budget * 1.5):
            err("AGENTS.md", f"{n} lines; hard limit {int(budget * 1.5)}. Move detail out", "agents-budget", "")
        elif n > budget:
            warn("AGENTS.md", f"{n} lines; target is about {budget}")
    if not (root / "PRODUCT.md").exists() and size != "docs":
        err("PRODUCT.md", "missing (core file; a docs-only repo records `size: docs` in "
                          f"{STAMP_FILE})", "core-files", "PRODUCT.md")
    claude = root / "CLAUDE.md"
    if claude.exists() and claude.read_text(encoding="utf-8").strip() != "@AGENTS.md":
        err("CLAUDE.md", "must contain only the line: @AGENTS.md", "claude-shim", "")
    for name in ("PRODUCT.md", "ARCHITECTURE.md", "REVIEW.md"):
        p = root / name
        if p.exists() and "last_reviewed" not in front_matter(p.read_text(encoding="utf-8")):
            warn(name, "front matter has no last_reviewed")


def _toml_version(path, target_tables):
    try:
        text = path.read_text(encoding="utf-8")
    except Exception:
        return None
    current_table = None
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("[["):
            current_table = None
            continue
        tm = TOML_TABLE.match(line)
        if tm:
            current_table = tm.group(1)
            continue
        if current_table in target_tables:
            vm = TOML_VERSION.match(line)
            if vm:
                return vm.group(1)
    return None


def manifest_version(root):
    root = Path(root)
    pkg = root / "package.json"
    if pkg.is_file():
        try:
            data = json.loads(pkg.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                ver = data.get("version")
                if isinstance(ver, str) and ver.strip():
                    return ("package.json", ver.strip())
        except Exception:
            pass

    pyproj = root / "pyproject.toml"
    if pyproj.is_file():
        ver = _toml_version(pyproj, ("project", "tool.poetry"))
        if ver is not None:
            return ("pyproject.toml", ver)

    cargo = root / "Cargo.toml"
    if cargo.is_file():
        ver = _toml_version(cargo, ("package",))
        if ver is not None:
            return ("Cargo.toml", ver)

    return None


def workspace_patterns(root, pkg):
    """Member patterns from pnpm-workspace.yaml, the parsed package.json, go.work and Cargo.toml."""
    pats = []
    ws = root / "pnpm-workspace.yaml"
    if ws.exists():
        pats += yaml_list(_read_text_loose(ws), "packages")
    w = pkg.get("workspaces")
    if isinstance(w, dict):
        w = w.get("packages")
    if isinstance(w, list):
        pats += [x for x in w if isinstance(x, str)]
    gw = root / "go.work"
    if gw.exists():
        text = _read_text_loose(gw)
        for m in re.finditer(r"^use\s*\((.*?)^\)", text, re.M | re.S):
            pats += [x.strip() for x in m.group(1).splitlines()
                     if x.strip() and not x.strip().startswith("//")]
        pats += re.findall(r"^use\s+([^\s(]+)", text, re.M)
    cargo = root / "Cargo.toml"
    if cargo.exists():
        m = re.search(r"^members\s*=\s*\[(.*?)\]", _read_text_loose(cargo), re.M | re.S)
        if m:
            pats += re.findall(r"[\"']([^\"']+)[\"']", m.group(1))
    return pats


def expand(root, patterns):
    """Directories matching the patterns that hold a STACK_MARKERS manifest, as sorted names."""
    found = set()
    for pat in patterns:
        pat = pat.strip().strip("'\"")
        if not pat or pat.startswith("!"):
            continue
        pat = pat[2:] if pat.startswith("./") else pat
        pat = pat.rstrip("/")
        if not pat or pat.startswith("/") or ".." in Path(pat).parts:
            continue
        try:
            candidates = (root,) if pat == "." else list(root.glob(pat))
        except ValueError:  # a pattern pathlib can't glob
            continue
        for p in candidates:
            rel = p.relative_to(root)
            if (p.is_dir() and not any(part.startswith(".") or part in SKIP_DIRS for part in rel.parts)
                    and any((p / marker).is_file() for _, marks in STACK_MARKERS for marker in marks)):
                found.add(rel.as_posix())
    return sorted(found)


def workspace_packages(root, pkg=None):
    """Workspace members (`.` for the root itself) as sorted repo-relative names.

    `pkg` is the root package.json already parsed by the caller; without it the file is read
    here, and an unreadable or malformed one counts as no package.json workspaces."""
    if pkg is None:
        try:
            pkg = json.loads((root / "package.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pkg = {}
    return expand(root, workspace_patterns(root, pkg if isinstance(pkg, dict) else {}))


def package_decision_dirs(root):
    """Existing docs/decisions folders of workspace members other than the root, sorted.

    A folder reached through a symlink is left out, so none can lie outside the repo."""
    dirs = []
    for name in workspace_packages(root):
        rel = Path(name) / "docs" / "decisions"
        if name != "." and (root / rel).is_dir() and not has_symlink_ancestor(root, rel.parts):
            dirs.append(root / rel)
    return sorted(dirs)


def check_changelog(root):
    path = root / "CHANGELOG.md"
    if not path.exists():
        return  # optional tier: checked only when present
    text = path.read_text(encoding="utf-8")
    sections = []
    for n, line in body_lines(text):
        if line.startswith("## "):
            sections.append([n, line, []])
        elif sections:
            sections[-1][2].append((n, line))
    if not sections:
        err("CHANGELOG.md", "first ## heading must be [Unreleased]", "changelog", "")
        return
    if sections[0][1].rstrip() != "## [Unreleased]":
        # Keyed once per file, so a release added above doesn't change this debt's identity.
        err("CHANGELOG.md", "first ## heading must be [Unreleased]", "changelog", "")
        n, line, _ = sections[0]
        if not VERSION_HEADING.match(line.rstrip()):
            err("CHANGELOG.md", f"line {n}: version heading must be '## [x.y.z] - YYYY-MM-DD'",
                "changelog", line.rstrip())

    for _, _, body in sections:
        for n, line in body:
            if line.startswith("### "):
                name = line[4:].strip()
                if name not in CHANGELOG_SUBSECTIONS:
                    warn("CHANGELOG.md", f"line {n}: unknown subsection '{name}'")

    seen_versions = set()
    prev_ver = None
    prev_ver_str = None
    released_sections = []
    for n, line, body in sections[1:]:
        m = VERSION_HEADING.match(line.rstrip())
        if not m:
            err("CHANGELOG.md", f"line {n}: version heading must be '## [x.y.z] - YYYY-MM-DD'",
                "changelog", line.rstrip())
            continue
        ver_str, date_str = m.group(1), m.group(2)
        try:
            datetime.date.fromisoformat(date_str)
        except ValueError:
            err("CHANGELOG.md", f"line {n}: invalid date {date_str}", "changelog", ver_str)
        ver_tuple = tuple(int(x) for x in ver_str.split("."))
        if ver_tuple in seen_versions:
            err("CHANGELOG.md", f"line {n}: duplicate version {ver_str}", "changelog", ver_str)
        elif prev_ver is not None and ver_tuple >= prev_ver:
            err("CHANGELOG.md", f"line {n}: {ver_str} is not below {prev_ver_str}; versions must be newest first",
                "changelog", ver_str)
        else:
            prev_ver = ver_tuple
            prev_ver_str = ver_str
        seen_versions.add(ver_tuple)
        released_sections.append((n, ver_str, ver_tuple, body))

    for n, ver_str, ver_tuple, body in released_sections:
        if ver_tuple[0] == 0:
            warn("CHANGELOG.md", f"line {n}: {ver_str} is a 0.x version; the first recorded version is 1.0.0")
        has_entries = any(
            line.strip() and not line.startswith("### ") and not LINK_REF.match(line.strip())
            for _, line in body
        )
        if not has_entries:
            warn("CHANGELOG.md", f"line {n}: release {ver_str} has no entries")

    if released_sections:
        mv = manifest_version(root)
        if mv is not None:
            file_name, file_ver = mv
            top_ver = released_sections[0][1]
            if top_ver != file_ver:
                warn("CHANGELOG.md", f"top release {top_ver} differs from {file_name} version {file_ver}")

def check_stamp(root):
    p = root / STAMP_FILE
    if not p.exists():
        warn(STAMP_FILE, "missing version stamp; adopt-standard writes it")
        return
    lines = stamp_lines(root)
    if not STAMP.match(lines[0] if lines else ""):
        err(STAMP_FILE, "first line must be a version like 1.0.0", "stamp", "")
    for line in lines[1:]:
        m = STAMP_SETTING.match(line)
        if not m:
            err(STAMP_FILE, f"invalid setting line {line!r}; expected `key: value`", "stamp", "")
            continue
        key, value = m.groups()
        if key == "budget":
            if not POSITIVE_INT.match(value):
                err(STAMP_FILE, f"budget must be a positive integer (got {value!r})", "stamp", "")
        elif key in STAMP_CHOICES:
            if value not in STAMP_CHOICES[key]:
                err(STAMP_FILE, f"{key} must be one of {sorted(STAMP_CHOICES[key])} (got {value!r})", "stamp", "")
        else:
            warn(STAMP_FILE, f"unknown setting {key!r}")


WORK_DIRS = [
    "docs/plans",
    "docs/superpowers/specs",
    "docs/superpowers/plans",
    "docs/superpowers/mockups",
    "docs/designs",
]
WORK_EXCLUDED_NAMES = {"README.md", "SITEMAP.md", "TEMPLATE.md"}
EGM_MARKER = "*Drafted with EGM*"
WORK_FILENAME_DATE = re.compile(r"^(\d{4}-\d{2}-\d{2})-")
EGM_DATE = re.compile(r"^\s*(?:[*-]\s+)?\*\*Date:\*\*\s*(\d{4}-\d{2}-\d{2})", re.M)


def _read_text_loose(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def _parse_iso_date(value: str):
    if not value:
        return None
    try:
        return datetime.date.fromisoformat(value.strip())
    except ValueError:
        return None


def has_symlink_ancestor(root: Path, rel_parts) -> bool:
    cur = root
    for part in rel_parts:
        cur = cur / part
        if cur.is_symlink():
            return True
    return False


def _has_egm_marker(text: str) -> bool:
    return any(line.strip() == EGM_MARKER for line in text.splitlines())


def _work_dir_match(root: Path, path: Path):
    root = Path(root)
    path = Path(path)
    if path.is_symlink() or not path.is_file():
        return None
    try:
        rel = path.relative_to(root)
    except ValueError:
        try:
            root = root.resolve()
            rel = path.resolve().relative_to(root)
        except ValueError:
            return None
    if len(rel.parts) < 2 or path.name.startswith(".") or path.name in WORK_EXCLUDED_NAMES:
        return None
    for part in rel.parts[:-1]:
        if part.startswith(".") or part in SKIP_DIRS:
            return None
    if has_symlink_ancestor(root, rel.parts[:-1]):
        return None
    for d in WORK_DIRS:
        parts = tuple(d.split("/"))
        if len(rel.parts) > len(parts) and rel.parts[:len(parts)] == parts:
            return d
    return None


def is_work_doc(root: Path, path: Path) -> bool:
    matched = _work_dir_match(root, path)
    if matched is None:
        return False
    if matched == "docs/designs":
        return _has_egm_marker(_read_text_loose(path))
    return True


def _work_doc_date(path: Path, is_design: bool, text: str):
    dt = _parse_iso_date(front_matter(text).get("opened", ""))
    if dt is not None:
        return dt
    m = WORK_FILENAME_DATE.match(path.name)
    if m:
        dt = _parse_iso_date(m.group(1))
        if dt is not None:
            return dt
    if is_design:
        m = EGM_DATE.search(text)
        if m:
            dt = _parse_iso_date(m.group(1))
            if dt is not None:
                return dt
    return None


def check_working_docs(root: Path) -> None:
    """Warn once with count and oldest date of undistilled working docs."""
    count = 0
    oldest = None
    for rel_dir in WORK_DIRS:
        if has_symlink_ancestor(root, Path(rel_dir).parts):
            continue
        base = root / rel_dir
        if not base.is_dir():
            continue
        is_design = rel_dir == "docs/designs"
        for d, dirs, files in os.walk(base, followlinks=False):
            dirs[:] = [x for x in dirs
                       if not x.startswith(".") and x not in SKIP_DIRS
                       and not (Path(d) / x).is_symlink()]
            for f in files:
                p = Path(d) / f
                if _work_dir_match(root, p) is None:
                    continue
                text = _read_text_loose(p)
                if is_design and not _has_egm_marker(text):
                    continue
                count += 1
                dt = _work_doc_date(p, is_design, text)
                if dt is not None:
                    cand = (dt, p.relative_to(root).as_posix())
                    if oldest is None or cand < oldest:
                        oldest = cand
    if count == 0:
        return
    if oldest is not None:
        age = max(0, (datetime.date.today() - oldest[0]).days)
        warn("working docs",
             f"{count} not distilled; oldest {age} days ({oldest[1]}); run close-plan when ready")
    else:
        warn("working docs", f"{count} not distilled; run close-plan when ready")

def check_review_bridge(root):
    """AGENTS.md's Code Review section, REVIEW.md and context.yaml agree with each other."""
    agents = root / "AGENTS.md"
    if not agents.exists():
        return
    text = agents.read_text(encoding="utf-8")
    has_heading = REVIEW_HEADING.search(text)
    if (root / "REVIEW.md").exists() and not has_heading:
        warn("AGENTS.md", "REVIEW.md exists but AGENTS.md has no 'Code Review' heading")
    if has_heading and not (root / "REVIEW.md").exists():
        err("AGENTS.md", "'Code Review' heading points at a missing REVIEW.md", "review-bridge", "")
    if (root / "context.yaml").exists() and "context.yaml" not in text:
        warn("AGENTS.md", "context.yaml exists but AGENTS.md does not mention it")


def check_context_yaml(root, strict):
    """context.yaml: version 0, a non-empty list of companion repos with paths."""
    p = root / "context.yaml"
    if not p.exists():
        return
    rel = "context.yaml"
    if yaml is None:
        warn(rel, "PyYAML not installed; context.yaml not checked (pip install pyyaml)")
        return
    try:
        doc = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as e:  # type: ignore[attr-defined]
        err(rel, f"YAML parse error: {str(e).splitlines()[0]}", "context-yaml", _yaml_error_key(e))
        return

    def bad(msg, key=None):
        err(rel, msg, "context-yaml", key or msg)

    if not isinstance(doc, dict):
        bad("top level must be a mapping")
        return
    if doc.get("version") != 0:
        bad(f"version must be 0 (got {doc.get('version')!r})")
    sources = doc.get("context")
    if not isinstance(sources, list) or not sources:
        bad("context must be a non-empty list; delete the file if there is no companion repo")
        return
    seen = set()
    for i, s in enumerate(sources, 1):
        tag = f"context[{i}]"
        if not isinstance(s, dict):
            bad(f"{tag}: entry is not a mapping", "entry is not a mapping")
            continue
        repo = str(s.get("repo", ""))
        repo_key = repo if s.get("repo") not in (None, "") else None
        placeholder = repo.startswith("<")
        if placeholder and strict:
            bad(f"{tag}: repo is an unfilled placeholder", repo_key or "repo is an unfilled placeholder")
        elif not placeholder and not REPO_SLUG.match(repo):
            msg = f"repo must be org/name (got {repo!r})"
            bad(f"{tag}: {msg}", repo_key or msg)
        if repo in seen:
            bad(f"{tag}: duplicate repo {repo}", repo_key or f"duplicate repo {repo}")
        seen.add(repo)
        paths = s.get("paths")
        if not isinstance(paths, list) or not paths:
            bad(f"{tag}: paths must be a non-empty list", repo_key or "paths must be a non-empty list")
            paths = []
        for key in ("name", "why"):
            if not s.get(key):
                warn(rel, f"{tag}: missing {key}")
        entry = s.get("entry")
        if entry and not str(entry).startswith("<") and paths \
                and not any(str(entry).startswith(str(x).rstrip("/")) for x in paths):
            warn(rel, f"{tag}: entry {entry!r} is not under any listed path")
        for key in s:
            if key not in CONTEXT_KEYS:
                warn(rel, f"{tag}: unknown key {key!r}")


def check_placeholders(root, files):
    for p in files:
        if is_template(p) or p.name == "README.md" or p.relative_to(root).parts[:2] == ("docs", "guides"):
            continue
        # Blank comments but keep their newlines so reported line numbers stay true.
        text = re.sub(r"<!--.*?-->", lambda m: "\n" * m.group().count("\n"),
                      p.read_text(encoding="utf-8"), flags=re.S)
        hits = [n for n, line in body_lines(text) if PLACEHOLDER.search(HTML_TAG.sub("", line))]
        if hits:
            err(p.relative_to(root), f"{len(hits)} unfilled placeholder line(s) at "
                                     f"{', '.join(map(str, hits))}", "placeholders", "")


def count_inferred(files):
    return sum(p.read_text(encoding="utf-8").count(INFERRED)
               for p in files if not is_template(p) and p.name != "README.md")


def baselinable(code):
    """A broken stamp or baseline file always fails; every other code can be recorded as debt."""
    return code != "stamp" and not code.startswith("baseline-")


def baseline_rows(root):
    """Lines of .the-guide-baseline with their endings, each paired with its (code, path, key),
    or None for a comment or blank line; [] when absent. Problems are `baseline-file` errors."""
    p = root / BASELINE_FILE
    if not os.path.lexists(p):
        return []
    try:
        text = p.read_bytes().decode("utf-8")
    except UnicodeDecodeError as e:
        err(BASELINE_FILE, f"not UTF-8 text ({e.reason} at byte {e.start})", "baseline-file", "")
        return []
    except OSError as e:
        err(BASELINE_FILE, f"unreadable ({e.strerror})", "baseline-file", "")
        return []
    rows = []
    for n, raw in enumerate(re.findall(r"[^\n]*\n|[^\n]+\Z", text), 1):
        line = raw[:-1] if raw.endswith("\n") else raw
        line = line[:-1] if line.endswith("\r") else line
        fields = line.split("\t")
        if len(fields) == 2:  # an editor stripped the tab before an empty key
            fields.append("")
        if not line.strip() or line.startswith("#"):
            rows.append((raw, None))
        elif len(fields) == 3 and fields[0] and fields[1]:
            rows.append((raw, tuple(fields)))
        else:
            err(BASELINE_FILE, f"line {n}: expected <code><TAB><path>[<TAB><key>]", "baseline-file", "")
    return rows


def load_baseline(root):
    """Counter of (code, path, key) listed in .the-guide-baseline; a line per occurrence."""
    return Counter(t for _, t in baseline_rows(root) if t)


def settle(listed, found):
    """Pay each found error from at most one listed occurrence.

    Returns (debt, new errors, Counter of listed occurrences no error paid). Without PyYAML,
    `rules-yaml` and `context-yaml` checks are reduced or skipped, so their debt never counts as unpaid.
    """
    remaining = Counter(listed)
    debt, new = [], []
    for e in found:
        if baselinable(e[0]) and remaining[e[:3]] > 0:
            remaining[e[:3]] -= 1
            debt.append(e)
        else:
            new.append(e)
    unpaid = Counter({t: n for t, n in remaining.items()
                      if n > 0 and not (yaml is None and t[0] in YAML_CODES)})
    return debt, new, unpaid


def refuse(msg, status=1):
    print(f"ERROR   {BASELINE_FILE}: {msg} [baseline-file]")
    sys.exit(status)


def write_baseline(root, found, files):
    """Create .the-guide-baseline from today's baselinable errors, sorted; never overwrite."""
    if yaml is None and ((root / "context.yaml").exists() or rules_files(files)):
        refuse("PyYAML is not installed; install PyYAML first (pip install pyyaml) "
               "so rules/context checks are complete", 2)
    records = sorted(e[:3] for e in found if baselinable(e[0]))
    for rec in records:
        if any(c in field for field in rec for c in "\t\r\n"):
            refuse(f"cannot record {rec[0]} in {rec[1]!r}: a tab or line break in its path or key; "
                   "fix that finding first")
    try:
        with open(root / BASELINE_FILE, "x", encoding="utf-8", newline="") as f:
            f.write("".join("\t".join(rec) + "\n" for rec in records))
    except FileExistsError:
        refuse("already exists; use --baseline prune, or edit it by hand")
    except OSError as e:
        refuse(f"cannot create ({e.strerror})")
    print(json.dumps({"written": len(records)}))


def prune_baseline(root, found):
    """Delete the lines no current error pays; keep every other line byte for byte."""
    if not os.path.lexists(root / BASELINE_FILE):
        refuse("does not exist; nothing to prune")
    rows = baseline_rows(root)
    problems = [e for e in errors if e[0] == "baseline-file"]
    if problems:
        for _, path, _, msg in problems:
            print(f"ERROR   {path}: {msg} [baseline-file]")
        sys.exit(1)
    unpaid = settle(Counter(t for _, t in rows if t), found)[2]
    kept = []
    for raw, t in rows:
        if t and unpaid[t] > 0:
            unpaid[t] -= 1
        else:
            kept.append(raw)
    if len(kept) < len(rows):
        try:
            with open(root / BASELINE_FILE, "w", encoding="utf-8", newline="") as f:
                f.write("".join(kept))
        except OSError as e:
            refuse(f"cannot rewrite ({e.strerror})")
    print(json.dumps({"removed": len(rows) - len(kept)}))


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--budget", type=int, help="AGENTS.md line target (default: stamp budget, else 100)")
    ap.add_argument("--strict", action="store_true", help="fail on unfilled placeholders")
    ap.add_argument("--baseline", choices=("write", "prune"),
                    help="write: record today's errors as debt; prune: drop debt that no longer occurs")
    a = ap.parse_args()
    root = Path(a.root).resolve()
    settings = stamp_settings(root, a.budget, a.strict)
    ddirs = decision_dirs(root)
    files = walk_docs(root, ddirs)
    check_basics(root, settings["budget"], settings.get("size"))
    check_changelog(root)
    check_stamp(root)
    check_links(root, files)
    rules_ids = check_rules_yaml(root, files)
    ids = check_ids(root, files, rules_ids)
    check_rules_map(root)
    check_adrs(root, files, ddirs)
    check_review_bridge(root)
    check_context_yaml(root, settings["strict"])
    check_working_docs(root)
    if settings["strict"]:
        check_placeholders(root, files)
    found = list(errors)
    if a.baseline == "write":
        write_baseline(root, found, files)
        return
    if a.baseline == "prune":
        prune_baseline(root, found)
        return
    has_baseline = os.path.lexists(root / BASELINE_FILE)
    listed = load_baseline(root)  # may add baseline-file errors
    debt, new, unpaid = settle(listed, errors)
    for code, path, key in sorted(unpaid.elements()):
        new.append(("baseline-stale", path, key,
                    f"{BASELINE_FILE} lists {code} {key!r}, which no longer occurs; run --baseline prune"))
    for line in warnings:
        print(line)
    for code, path, _, msg in debt:
        print(f"debt    {path}: {msg} [{code}]")
    for code, path, _, msg in new:
        print(f"ERROR   {path}: {msg} [{code}]")
    debt_note = f", {len(debt)} debt" if has_baseline else ""
    print(f"\n{len(files)} files scanned, {len(ids)} IDs defined, "
          f"{len(new)} error(s){debt_note}, {len(warnings)} warning(s), "
          f"{count_inferred(files)} unverified claim(s) marked {INFERRED}")
    sys.exit(1 if new else 0)


if __name__ == "__main__":
    main()
