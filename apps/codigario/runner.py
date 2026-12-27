#!/usr/bin/env python3
"""Codigario: runs examples in the project's own Python.

One JSON request per line on stdin, one JSON answer per line on stdout. No ports.
  {"id": 1, "op": "run",   "code": "...", "set": {"q": 0.5}}
  {"id": 2, "op": "trace", "code": "...", "limit": 400}
  {"id": 3, "op": "reset"}
Variables stay alive between requests, as in a notebook.
"""
import ast
import base64
import contextlib
import io
import json
import os
import reprlib
import sys
import traceback

os.environ.setdefault("MPLBACKEND", "Agg")
FILE = "<example>"
MAX_TEXT = 60_000
short = reprlib.Repr()
short.maxstring = short.maxother = 160
short.maxlist = short.maxtuple = short.maxdict = short.maxset = 12


class Stop(BaseException):
    """Ends a step-by-step run that is too long."""


def new_space():
    return {"__name__": "__main__", "__builtins__": __builtins__}


def show(value):
    """Small, safe description of a value; arrays also carry their shape."""
    out = {"type": type(value).__name__}
    try:
        shape = getattr(value, "shape", None)
        if isinstance(shape, tuple):
            out["shape"] = [int(x) for x in shape]
        big = isinstance(shape, tuple) and getattr(value, "size", 0) > 200
        out["text"] = f"{type(value).__name__}{shape}" if big else short.repr(value)
        if isinstance(shape, tuple) and not big and hasattr(value, "tolist") and len(shape) in (1, 2):
            out["table"] = json.loads(json.dumps(value.tolist(), default=str))
    except Exception as e:
        out["text"] = f"<{type(e).__name__}>"
    return out


def visible(space):
    skip = (type(sys), type(show), type)
    return {k: v for k, v in list(space.items()) if not k.startswith("_") and not isinstance(v, skip)}


def figures():
    plt = sys.modules.get("matplotlib.pyplot")
    if not plt:
        return []
    out = []
    for n in plt.get_fignums():
        buf = io.BytesIO()
        plt.figure(n).savefig(buf, format="png", dpi=110, bbox_inches="tight")
        out.append(base64.b64encode(buf.getvalue()).decode())
    plt.close("all")
    return out


def prepare(code, values):
    """Compiled body and last expression; `values` replace top-level numbers (sliders)."""
    tree = ast.parse(code, FILE)
    for n in tree.body:
        if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name) \
                and n.targets[0].id in values:
            n.value = ast.copy_location(ast.Constant(values[n.targets[0].id]), n.value)
    last = None
    if tree.body and isinstance(tree.body[-1], ast.Expr):
        last = compile(ast.Expression(tree.body.pop().value), FILE, "eval")
    return compile(tree, FILE, "exec"), last


def clean_error(e):
    tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == FILE]
    line = e.lineno if isinstance(e, SyntaxError) else tb[-1].lineno if tb else None
    return {"type": type(e).__name__, "message": str(e), "line": line}


def execute(space, req, tracer=None):
    out, result, error, html = io.StringIO(), None, None, None
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            body, last = prepare(req["code"], req.get("set") or {})
            try:
                sys.settrace(tracer(out) if tracer else None)
                exec(body, space)
                value = eval(last, space) if last else None
            finally:
                sys.settrace(None)
            if value is not None:
                space["_"] = value
                result = show(value)
                if hasattr(value, "_repr_html_"):
                    html = value._repr_html_()
        except Stop:
            pass
        except KeyboardInterrupt:
            error = {"type": "KeyboardInterrupt", "message": "", "line": None}
        except SystemExit:
            pass
        except BaseException as e:
            error = clean_error(e)
        pics = figures()
    text = out.getvalue()
    return {"stdout": text[:MAX_TEXT], "cut": len(text) > MAX_TEXT, "result": result, "html": html,
            "figures": pics, "error": error}


def trace(space, req):
    limit, steps = min(int(req.get("limit", 400)), 5000), []
    state = {"cut": False}

    def make(out):
        def step(frame, event, arg):
            if frame.f_code.co_filename != FILE:
                return None  # library code is not shown line by line
            if event in ("line", "return"):
                if len(steps) >= limit:
                    state["cut"] = True
                    raise Stop
                name = frame.f_code.co_name
                s = {"line": frame.f_lineno, "event": event, "where": "" if name == "<module>" else name,
                     "vars": {k: show(v) for k, v in visible(frame.f_locals).items()}, "out": len(out.getvalue())}
                if event == "return" and s["where"]:
                    s["returned"] = show(arg)
                steps.append(s)
            return step
        return step

    answer = execute(space, req, make)
    return {**answer, "steps": steps, "steps_cut": state["cut"]}


def main():
    channel = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)  # C code that prints cannot break the answers
    if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]):
        os.chdir(sys.argv[1])
        sys.path.insert(0, sys.argv[1])
    commands = os.fdopen(os.dup(0), "r", encoding="utf-8")
    os.dup2(os.open(os.devnull, os.O_RDONLY), 0)  # input() in an example must not read commands
    space = new_space()
    while True:
        try:
            line = commands.readline()
            if not line:
                return
            req = json.loads(line)
            if req["op"] == "reset":
                space, answer = new_space(), {}
            elif req["op"] == "trace":
                answer = trace(space, req)
            else:
                answer = execute(space, req)
            answer["vars"] = {k: show(v) for k, v in visible(space).items()}
        except KeyboardInterrupt:
            continue
        except Exception as e:
            req, answer = {"id": None}, {"error": clean_error(e)}
        channel.write(json.dumps({"id": req.get("id"), **answer}, ensure_ascii=False, default=str) + "\n")
        channel.flush()


if __name__ == "__main__":
    main()
