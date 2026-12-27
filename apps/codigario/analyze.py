#!/usr/bin/env python3
"""Codigario: free (no AI) structure of a Python file or notebook, as JSON on stdout.

The code is only parsed, never run. Usage: python -I analyze.py FILE
"""
import ast
import builtins
import inspect
import io
import json
import re
import sys
import tokenize

BUILTINS = set(dir(builtins)) | {"__file__", "__name__"}
FUNCS = (ast.FunctionDef, ast.AsyncFunctionDef)
COMPS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)


class Flow(ast.NodeVisitor):
    """Names a piece of code needs from outside (uses) and leaves behind (defs)."""

    def __init__(self):
        self.uses, self.defs, self.changed = set(), set(), set()

    def use(self, name):
        if name not in self.defs:
            self.uses.add(name)

    def visit_Name(self, n):
        if isinstance(n.ctx, ast.Load):
            self.use(n.id)
        else:
            self.defs.add(n.id)

    def visit_Assign(self, n):
        self.visit(n.value)
        for t in n.targets:
            self.visit(t)

    def visit_AnnAssign(self, n):
        self.visit(n.annotation)
        if n.value:
            self.visit(n.value)
            self.visit(n.target)

    def visit_AugAssign(self, n):
        self.visit(n.value)
        if isinstance(n.target, ast.Name):
            self.use(n.target.id)
        self.visit(n.target)

    def visit_For(self, n):
        self.visit(n.iter)
        self.visit(n.target)
        for s in n.body + n.orelse:
            self.visit(s)

    visit_AsyncFor = visit_For

    def _store_into(self, n):
        # x[0] = 1 and x.a = 1 change x without defining it
        if isinstance(n.ctx, ast.Store):
            base = n
            while isinstance(base, (ast.Attribute, ast.Subscript)):
                base = base.value
            if isinstance(base, ast.Name):
                self.changed.add(base.id)
        self.generic_visit(n)

    visit_Attribute = visit_Subscript = _store_into

    def visit_Import(self, n):
        for a in n.names:
            self.defs.add((a.asname or a.name).split(".")[0])

    visit_ImportFrom = visit_Import

    def visit_ExceptHandler(self, n):
        if n.name:
            self.defs.add(n.name)
        self.generic_visit(n)

    def _inner(self, nodes, bound=()):
        f = Flow()
        f.defs |= set(bound)
        for x in nodes:
            f.visit(x)
        for u in f.uses:
            self.use(u)
        return f

    def _function(self, n):
        a = n.args
        for x in a.defaults + [d for d in a.kw_defaults if d]:
            self.visit(x)
        args = a.posonlyargs + a.args + a.kwonlyargs + [x for x in (a.vararg, a.kwarg) if x]
        names = {x.arg for x in args}
        if isinstance(n, ast.Lambda):
            self._inner([n.body], names)
            return
        for x in n.decorator_list + [y.annotation for y in args if y.annotation]:
            self.visit(x)
        self.defs.add(n.name)
        shared = {g for x in ast.walk(n) if isinstance(x, ast.Global) for g in x.names}
        self.changed |= shared
        self._inner(n.body, names)

    visit_FunctionDef = visit_AsyncFunctionDef = visit_Lambda = _function

    def visit_ClassDef(self, n):
        for x in n.bases + n.decorator_list + [k.value for k in n.keywords]:
            self.visit(x)
        self.defs.add(n.name)
        self._inner(n.body)

    def _comp(self, n):
        # the variable of a comprehension stays inside it
        bound = {x.id for g in n.generators for x in ast.walk(g.target) if isinstance(x, ast.Name)}
        self.visit(n.generators[0].iter)
        parts = [n.key, n.value] if isinstance(n, ast.DictComp) else [n.elt]
        rest = [c for g in n.generators for c in g.ifs] + [g.iter for g in n.generators[1:]]
        self._inner(parts + rest, bound)

    visit_ListComp = visit_SetComp = visit_DictComp = visit_GeneratorExp = _comp


def comments(src):
    """{line: comment text}; an unfinished file gives what could be read."""
    out = {}
    try:
        for t in tokenize.generate_tokens(io.StringIO(src).readline):
            if t.type == tokenize.COMMENT:
                out[t.start[0]] = t.string.lstrip("#").strip()
    except (tokenize.TokenError, SyntaxError):
        pass
    return {k: v for k, v in out.items() if v and not v.startswith("!") and not re.fullmatch(r"[-=*#~_ ]+", v)}


def clean_magics(src):
    """Jupyter magics are not Python: blank them, keeping the line count."""
    lines, found = src.split("\n"), []
    first = next((l for l in lines if l.strip()), "")
    if first.startswith("%%"):
        if not re.match(r"%%(time|timeit|capture)\b", first):
            return "\n" * (len(lines) - 1), [first.strip()]
    for i, l in enumerate(lines):
        if re.match(r"\s*(%|!)", l):
            found.append(l.strip())
            lines[i] = re.match(r"\s*", l)[0] + "pass"
    return "\n".join(lines), found


def imports_of(tree):
    out = []
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            out += [{"module": a.name, "name": None, "alias": a.asname or a.name.split(".")[0]} for a in n.names]
        elif isinstance(n, ast.ImportFrom):
            mod = "." * n.level + (n.module or "")
            out += [{"module": mod, "name": a.name, "alias": a.asname or a.name} for a in n.names]
    return out


def dotted(n):
    parts = []
    while isinstance(n, ast.Attribute):
        parts.append(n.attr)
        n = n.value
    return ".".join([n.id, *reversed(parts)]) if isinstance(n, ast.Name) else None


def describe(nodes):
    f = Flow()
    for n in nodes:
        f.visit(n)
    calls = {dotted(x.func) for n in nodes for x in ast.walk(n) if isinstance(x, ast.Call)}
    params = []
    for n in nodes:  # x = 0.5 at the top level: a value a slider can move
        if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name):
            v = n.value
            sign = -1 if isinstance(v, ast.UnaryOp) and isinstance(v.op, ast.USub) else 1
            v = v.operand if sign < 0 else v
            if isinstance(v, ast.Constant) and type(v.value) in (int, float):
                params.append({"name": n.targets[0].id, "value": sign * v.value, "line": n.lineno})
    return {"uses": f.uses - BUILTINS, "defs": f.defs, "changed": f.changed,
            "calls": sorted(c for c in calls if c), "params": params}


def signature(n):
    ret = f" -> {ast.unparse(n.returns)}" if n.returns else ""
    return f"{n.name}({ast.unparse(n.args)}){ret}"


def start_of(n):
    return min([n.lineno] + [d.lineno for d in getattr(n, "decorator_list", [])])


def title_from(nodes, info):
    if all(isinstance(n, (ast.Import, ast.ImportFrom)) for n in nodes):
        return "imports"
    if info["defs"]:
        names = sorted(info["defs"], key=lambda d: next(
            (x.lineno for n in nodes for x in ast.walk(n) if getattr(x, "id", getattr(x, "name", None)) == d), 0))
        return ", ".join(names[:3]) + ("…" if len(names) > 3 else "")
    return (info["calls"] or ["code"])[0]


def is_text(n):
    """A loose string between definitions: a note, not code."""
    return isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant) and isinstance(n.value.value, str)


def split_script(tree, src):
    """Top-level pieces: each def/class alone; other statements split at blank line + comment."""
    lines, groups, cur, texts = src.split("\n"), [], [], {}

    def flush():
        if cur:
            groups.append(list(cur))
            cur.clear()

    for n in tree.body:
        if is_text(n):
            flush()
            texts.setdefault(len(groups), []).append(inspect.cleandoc(n.value.value))
            continue
        if isinstance(n, FUNCS + (ast.ClassDef,)):
            flush()
            groups.append([n])
            continue
        if cur:
            gap = lines[cur[-1].end_lineno:start_of(n) - 1]
            was_import = isinstance(cur[-1], (ast.Import, ast.ImportFrom))
            is_import = isinstance(n, (ast.Import, ast.ImportFrom))
            has_comment = any(l.strip().startswith("#") for l in gap)
            if was_import != is_import or (has_comment and any(not l.strip() for l in gap)):
                flush()
        cur.append(n)
    flush()
    return groups, texts


def make_block(bid, nodes, src, notes, **extra):
    lines = src.split("\n")
    start, end = start_of(nodes[0]), nodes[-1].end_lineno
    marks = comments(src)
    top = start
    while top > 1 and lines[top - 2].strip().startswith("#"):
        top -= 1
    head = [marks[i] for i in range(top, start) if i in marks]
    info = describe(nodes)
    n = nodes[0]
    single = len(nodes) == 1 and isinstance(n, FUNCS + (ast.ClassDef,))
    kind = "class" if single and isinstance(n, ast.ClassDef) else "function" if single else "code"
    if kind == "code" and all(isinstance(x, (ast.Import, ast.ImportFrom)) for x in nodes):
        kind = "imports"
    doc = ast.get_docstring(n) if single else None
    block = {
        "id": bid, "kind": kind, "title": n.name if single else title_from(nodes, info),
        "start": top, "end": end, "code": "\n".join(lines[top - 1:end]),
        "notes": [x for x in [*notes, "\n".join(head), doc] if x],
        "comments": [{"line": i, "text": t} for i, t in marks.items() if start <= i <= end],
        "children": [], **info, **extra,
    }
    if kind == "function":
        block["signature"] = signature(n)
    if kind == "class":
        block["children"] = [
            {"title": m.name, "signature": signature(m), "start": start_of(m), "end": m.end_lineno,
             "notes": [ast.get_docstring(m)] if ast.get_docstring(m) else []}
            for m in n.body if isinstance(m, FUNCS)]
    return block


def link(blocks):
    """Arrows: from the block that last set a name to the block that needs it."""
    final, edges = {}, {}
    for b in blocks:
        if b["kind"] != "imports":
            for d in b["defs"]:
                final[d] = b["id"]
    last, imported = {}, set()
    for b in blocks:
        imported |= {i["alias"] for i in b["imports"]}
        for name in b["uses"] - imported:
            # a function body runs later, so it may need something defined below it
            src = last.get(name) or (final.get(name) if b["kind"] in ("function", "class") else None)
            if src and src != b["id"]:
                edges.setdefault((src, b["id"]), set()).add(name)
        if b["kind"] != "imports":
            for d in b["defs"] | (b["changed"] - imported):
                last[d] = b["id"]
    return [{"from": a, "to": b, "names": sorted(n)} for (a, b), n in edges.items()]


def analyze_script(src):
    tree = ast.parse(src)
    body, notes = tree.body, []
    if ast.get_docstring(tree):
        notes, tree.body = [ast.get_docstring(tree)], body[1:]
    blocks = []
    groups, texts = split_script(tree, src)
    for i, nodes in enumerate(groups):
        b = make_block(f"b{i}", nodes, src, texts.get(i, []), cell=None, section=None)
        b["imports"] = imports_of(ast.Module(nodes, []))
        blocks.append(b)
    return {"notes": notes, "sections": [], "blocks": blocks, "errors": []}


def analyze_notebook(nb):
    blocks, sections, errors, pending, section, intro = [], [], [], [], None, []
    for i, c in enumerate(nb.get("cells", [])):
        raw = c.get("source", "")
        src = raw if isinstance(raw, str) else "".join(raw)
        if c.get("cell_type") == "markdown":
            fence = False
            for l in src.split("\n"):
                fence ^= l.strip().startswith("```")
                m = None if fence else re.match(r"(#{1,6})\s+(.+?)\s*#*$", l)
                if m:
                    section = len(sections)
                    sections.append({"level": len(m[1]), "title": m[2], "cell": i})
            pending.append(src)
            continue
        if c.get("cell_type") != "code" or not src.strip():
            continue
        clean, magics = clean_magics(src)
        base = {"cell": i, "section": section, "magics": magics}
        try:
            nodes = ast.parse(clean).body
        except SyntaxError as e:
            errors.append({"cell": i, "line": e.lineno, "message": e.msg})
            nodes = None
        if nodes:
            b = make_block(f"c{i}", nodes, clean, pending, **base)
            b["imports"] = imports_of(ast.Module(nodes, []))
            b["start"], b["end"] = 1, src.count("\n") + 1
        else:
            b = {"id": f"c{i}", "kind": "code", "title": magics[0] if magics else f"cell {i + 1}", "start": 1,
                 "end": src.count("\n") + 1, "notes": list(pending), "comments": [], "children": [], "uses": set(),
                 "defs": set(), "changed": set(), "calls": [], "params": [], "imports": [], **base}
        b["code"] = src
        blocks.append(b)
        pending = []
    if pending:
        intro = pending  # closing markdown with no code after it
    return {"notes": intro, "sections": sections, "blocks": blocks, "errors": errors}


def analyze(path):
    with open(path, "rb") as f:
        data = f.read()
    if path.endswith(".ipynb"):
        nb = json.loads(data.decode("utf-8-sig"))
        lang = nb.get("metadata", {}).get("kernelspec", {}).get("language") or "python"
        out = {"kind": "notebook", "lang": lang, **analyze_notebook(nb)}
    else:
        enc, _ = tokenize.detect_encoding(io.BytesIO(data).readline)
        src = data.decode(enc).replace("\r\n", "\n")
        out = {"kind": "script", "lang": "python", **analyze_script(src)}
    out["edges"] = link(out["blocks"])
    for b in out["blocks"]:
        for k in ("uses", "defs", "changed"):
            b[k] = sorted(b[k])
    return out


if __name__ == "__main__":
    try:
        result = analyze(sys.argv[1])
    except SyntaxError as e:
        result = {"error": e.msg, "line": e.lineno}
    except (OSError, ValueError, IndexError) as e:
        result = {"error": str(e)}
    json.dump(result, sys.stdout, ensure_ascii=False)
