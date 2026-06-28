#!/usr/bin/env python
"""
tools/check-js.py
Lightweight, dependency-free sanity check for the frontend ES modules.
It does NOT fully parse JavaScript; it catches the most common breakage
that leaves the whole app "stuck loading":
  - unbalanced ( ) [ ] { }
  - unterminated string / template literal
  - stray closing bracket
Run before launching Docker. Exits non-zero (and prints file:line) on the
first problem so it can gate a build. Usage:
    python tools/check-js.py            # scans ../frontend/js
    python tools/check-js.py path/to/js
"""
import glob
import os
import sys

OPEN = "([{"
CLOSE = ")]}"
MATCH = {")": "(", "]": "[", "}": "{"}


def scan(path):
    """Return a list of (line, message) problems for one file."""
    s = open(path, encoding="utf-8").read()
    i, n = 0, len(s)
    line = 1
    stack = []          # (char, line)
    mode = None         # None | "'" | '"' | '`' | '//' | '/*'
    mode_line = 0
    problems = []

    while i < n:
        c = s[i]
        nx = s[i + 1] if i + 1 < n else ""

        if c == "\n":
            line += 1

        # inside a string / template literal
        if mode in ("'", '"', "`"):
            if c == "\\":
                i += 2
                continue
            if c == mode:
                mode = None
            i += 1
            continue
        # inside comments
        if mode == "//":
            if c == "\n":
                mode = None
            i += 1
            continue
        if mode == "/*":
            if c == "*" and nx == "/":
                mode = None
                i += 2
                continue
            i += 1
            continue

        # normal code
        if c == "/" and nx == "/":
            mode = "//"
            i += 2
            continue
        if c == "/" and nx == "*":
            mode = "/*"
            i += 2
            continue
        if c in ("'", '"', "`"):
            mode = c
            mode_line = line
            i += 1
            continue
        if c in OPEN:
            stack.append((c, line))
        elif c in CLOSE:
            if not stack:
                problems.append((line, f"stray closing '{c}'"))
            elif stack[-1][0] != MATCH[c]:
                op, ol = stack[-1]
                problems.append((line, f"'{c}' closes '{op}' opened at line {ol}"))
                stack.pop()
            else:
                stack.pop()
        i += 1

    if mode in ("'", '"', "`"):
        problems.append((mode_line, f"unterminated string/template ({mode})"))
    for op, ol in stack:
        problems.append((ol, f"unclosed '{op}'"))
    return problems


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        os.path.dirname(__file__), "..", "frontend", "js")
    base = os.path.normpath(base)
    files = sorted(glob.glob(os.path.join(base, "**", "*.js"), recursive=True))
    if not files:
        print(f"check-js: no .js files under {base}")
        return 1

    bad = 0
    for f in files:
        problems = scan(f)
        rel = os.path.relpath(f)
        if problems:
            bad += 1
            for ln, msg in problems:
                print(f"  {rel}:{ln}  {msg}")

    if bad:
        print(f"\ncheck-js: FAIL - {bad} file(s) with problems.")
        return 1
    print(f"check-js: OK - {len(files)} file(s) clean.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
