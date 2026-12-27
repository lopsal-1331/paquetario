import json
import pathlib
import subprocess
import sys
import unittest

RUNNER = pathlib.Path(__file__).parent.parent / "runner.py"


def talk(*reqs):
    text = "".join(json.dumps({"id": i, "op": "run", **r}) + "\n" for i, r in enumerate(reqs))
    p = subprocess.run([sys.executable, "-B", RUNNER], input=text, capture_output=True, text=True, timeout=30)
    return [json.loads(l) for l in p.stdout.splitlines()]


class Runner(unittest.TestCase):
    def test_variables_survive_and_last_value_shows(self):
        _, r = talk({"code": "x = 2"}, {"code": "print('hi')\nx + 1"})
        self.assertEqual((r["stdout"], r["result"]["text"]), ("hi\n", "3"))

    def test_slider_replaces_a_number(self):
        r, = talk({"code": "q = 1\nq * 10", "set": {"q": 2.5}})
        self.assertEqual(r["result"]["text"], "25.0")

    def test_error_has_line_and_does_not_kill_it(self):
        r, after = talk({"code": "a = 1\na / 0"}, {"code": "a"})
        self.assertEqual((r["error"]["type"], r["error"]["line"]), ("ZeroDivisionError", 2))
        self.assertEqual(after["result"]["text"], "1")

    def test_trace_follows_loop_and_function(self):
        r, = talk({"op": "trace", "code": "def f(n):\n    m = n * 2\n    return m\nt = 0\nfor i in range(2):\n    t += f(i)\n"})
        self.assertTrue(any(s["where"] == "f" and s["vars"].get("m", {}).get("text") == "2" for s in r["steps"]))
        self.assertEqual(r["vars"]["t"]["text"], "2")

    def test_endless_loop_is_cut_when_tracing(self):
        r, = talk({"op": "trace", "code": "while True:\n    pass", "limit": 50})
        self.assertTrue(r["steps_cut"])

    def test_input_does_not_eat_commands(self):
        r, after = talk({"code": "input()"}, {"code": "7"})
        self.assertEqual((r["error"]["type"], after["result"]["text"]), ("EOFError", "7"))


if __name__ == "__main__":
    unittest.main()
