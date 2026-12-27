import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import analyze as a  # noqa: E402


def run(src):
    r = a.analyze_script(src)
    return r["blocks"], {(e["from"], e["to"]): e["names"] for e in a.link(r["blocks"])}


class Script(unittest.TestCase):
    def test_function_is_linked_to_its_caller(self):
        blocks, edges = run("def f(x):\n    return x\n\ny = f(2)\n")
        self.assertEqual([b["kind"] for b in blocks], ["function", "code"])
        self.assertEqual(edges, {("b0", "b1"): ["f"]})

    def test_function_can_use_one_defined_below(self):
        _, edges = run("def f():\n    return g()\n\ndef g():\n    return 1\n")
        self.assertEqual(edges, {("b1", "b0"): ["g"]})

    def test_comprehension_variable_does_not_leak(self):
        blocks, _ = run("a = [i * k for i in range(3)]\n")
        self.assertEqual((blocks[0]["defs"], blocks[0]["uses"]), ({"a"}, {"k"}))

    def test_function_locals_do_not_leak(self):
        blocks, _ = run("def f(x):\n    t = x + w\n    return t\n")
        self.assertEqual((blocks[0]["defs"], blocks[0]["uses"]), ({"f"}, {"w"}))

    def test_comment_and_docstring_become_notes(self):
        blocks, _ = run('# The gain\ndef f():\n    """Doc."""\n')
        self.assertEqual(blocks[0]["notes"], ["The gain", "Doc."])
        self.assertEqual(blocks[0]["start"], 1)

    def test_loose_string_is_a_note_for_the_next_block(self):
        blocks, _ = run('x = 1\n"""Part two."""\ny = 2\n')
        self.assertEqual([b["notes"] for b in blocks], [[], ["Part two."]])

    def test_numeric_parameters(self):
        blocks, _ = run("q = 0.5\nn = -3\nok = True\n")
        self.assertEqual([(p["name"], p["value"]) for p in blocks[0]["params"]], [("q", 0.5), ("n", -3)])


class Notebook(unittest.TestCase):
    def nb(self, *cells):
        r = a.analyze_notebook({"cells": [{"cell_type": t, "source": s} for t, s in cells]})
        return r, a.link(r["blocks"])

    def test_markdown_sections_and_flow(self):
        r, edges = self.nb(("markdown", "# Data\nWhy"), ("code", "x = [1]"), ("code", "x[0] = 2"), ("code", "print(x)"))
        self.assertEqual(r["sections"][0]["title"], "Data")
        self.assertEqual(r["blocks"][0]["notes"], ["# Data\nWhy"])
        self.assertEqual([(e["from"], e["to"]) for e in edges], [("c1", "c2"), ("c2", "c3")])

    def test_magics_and_broken_cells_survive(self):
        r, _ = self.nb(("code", "%matplotlib inline\nx = 1"), ("code", "x = = 2"), ("code", "%%bash\nls -la"))
        self.assertEqual(len(r["blocks"]), 3)
        self.assertEqual(len(r["errors"]), 1)
        self.assertEqual(r["blocks"][0]["code"], "%matplotlib inline\nx = 1")


if __name__ == "__main__":
    unittest.main()
