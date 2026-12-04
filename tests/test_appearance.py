import unittest
from size_viewer.appearance import valid_color, valid_style_colors, valid_accent_colors


class AppearanceTests(unittest.TestCase):
    def test_color_validation(self):
        self.assertTrue(valid_color("hsla(200, 50%, 60%, 0.5)"))
        for color in ("red", "hsla(361, 50%, 60%, 1)", "hsla(0, 101%, 50%, 1)", "hsla(0, 0%, 0%, 2)"):
            self.assertFalse(valid_color(color))

    def test_dynamic_colors_are_validated(self):
        color = "hsla(200, 50%, 60%, 1)"
        self.assertEqual(valid_accent_colors({"installable": color, "bad": color}), {"installable": color})
        self.assertEqual(valid_accent_colors({"/disk": color, "": color}, disk=True), {"/disk": color})

    def test_only_known_colors_are_loaded(self):
        self.assertEqual(valid_style_colors({"glass": {"text": "hsla(0, 0%, 100%, 1)", "bad": "red"}, "unknown": {}}),
                         {"glass": {"text": "hsla(0, 0%, 100%, 1)"}})


if __name__ == "__main__":
    unittest.main()
