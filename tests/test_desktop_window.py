"""Synthetic launcher tests: no Edge process or Windows desktop window is opened."""
import importlib
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock, patch

from desktop_window import Display, Windows, browser_args, launch_panel


class FakeClock:
    def __init__(self):
        self.now = 0

    def __call__(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class DesktopWindowTests(unittest.TestCase):
    def setUp(self):
        self.display = Display(0, 0, 1414, 853)
        self.args = (Path("edge.exe"), "http://127.0.0.1:18787/panel.html", Path("test-profile"))

    def test_screenshot_size_centered_and_non_maximizing(self):
        rect = self.display.panel()
        self.assertEqual(rect, (141, 64, 1131, 725))
        arguments = browser_args(*self.args, self.display)
        self.assertIn("--window-size=1131,725", arguments)
        self.assertIn("--window-position=141,64", arguments)
        self.assertFalse(any("maximized" in arg or "fullscreen" in arg for arg in arguments))

    def test_bounds_for_taskbars_secondary_hidpi_monitors_tiny_surfaces(self):
        screens = [
            Display(-2560, 45, 0, 1440, 1.5),
            Display(2560, -1440, 4480, -70, 1.25),
            Display(0, 0, 398, 237, 2),
            Display(0, 48, 3840, 2160, 2),
        ]
        for screen in screens:
            for x, y, w, h in (screen.panel(), screen.splash()):
                with self.subTest(screen=screen, rect=(x, y, w, h)):
                    self.assertGreater(w, 0)
                    self.assertGreater(h, 0)
                    self.assertGreaterEqual(x, screen.left)
                    self.assertGreaterEqual(y, screen.top)
                    self.assertLessEqual(x + w, screen.right)
                    self.assertLessEqual(y + h, screen.bottom)
                    self.assertLessEqual(abs((2*x + w) - (screen.left + screen.right)), 1)
                    self.assertLessEqual(abs((2*y + h) - (screen.top + screen.bottom)), 1)

    def test_native_placement_keeps_splash_topmost_and_panel_normal(self):
        api = object.__new__(Windows)
        api._GetAncestor = Mock(return_value=701)
        api._GetWindowLongW = Mock(return_value=0x40)
        api._SetWindowLongW = Mock()
        api._SetWindowPos = Mock()
        api.place_splash(700, self.display.splash())
        api._SetWindowLongW.assert_called_once_with(701, -20, 0x080000c0)
        api._SetWindowPos.assert_called_once_with(701, -1, *self.display.splash(), 0x0210)

        api.owns = Mock(return_value=True)
        api._IsZoomed = Mock(return_value=True)
        api._IsIconic = Mock()
        def record_placement(hwnd, placement):
            self.assertEqual(hwnd, 123)
            self.assertEqual(placement._obj.showCmd, 4)
            self.assertEqual(placement._obj.flags, 0)
        api._GetWindowPlacement = Mock(return_value=True)
        api._SetWindowPlacement = Mock(side_effect=record_placement)
        api._SetWindowPos.reset_mock()
        api.place_panel(123, 456, self.display.panel())
        api.owns.assert_called_once_with(123, 456)
        api._SetWindowPos.assert_called_once_with(123, -2, *self.display.panel(), 0x0210)
        api._SetWindowPlacement.assert_called_once()
        api.owns.return_value = False
        api._SetWindowPos.reset_mock()
        api.place_panel(999, 456, self.display.panel())
        api._SetWindowPos.assert_not_called()

    def test_only_visible_unowned_chromium_window_from_exact_process(self):
        api = object.__new__(Windows)
        api._enum_callback = lambda cb: cb
        def enum_windows(visit, _):
            for hwnd in (201, 202, 203, 204, 205, 206):
                if not visit(hwnd, 0):
                    break
        api._EnumWindows = enum_windows
        api.owns = lambda hwnd, pid: pid == 456 and hwnd != 201
        api._IsWindowVisible = lambda hwnd: hwnd != 202
        api._GetWindow = lambda hwnd, _: 205 if hwnd == 203 else None
        def name(hwnd, buffer, _):
            buffer.value = "OtherClass" if hwnd == 204 else "Chrome_WidgetWin_1"
        api._GetClassNameW = name
        self.assertEqual(api.find_panel(456), 205)
        self.assertIsNone(api.find_panel(789))

    def test_loader_waits_for_panel_and_handle_close_stops_wait(self):
        fake_clock = FakeClock()
        process = Mock(pid=456)
        process.poll.return_value = None
        spawn = Mock(return_value=process)
        api = Mock()
        api.find_panel.side_effect = [None, None, 123]
        api.owns.side_effect = [True, False]
        session = launch_panel(*self.args, self.display, api, spawn=spawn, clock=fake_clock, sleep=fake_clock.sleep)
        self.assertEqual(session.hwnd, 123)
        self.assertGreaterEqual(fake_clock.now, .1)
        api.place_panel.assert_called_once_with(123, 456, self.display.panel())
        self.assertTrue(session.wait(sleep=fake_clock.sleep))
        process.wait.assert_not_called()

    def test_timeout_unpins_loader_and_slow_window_can_still_be_positioned(self):
        fake_clock = FakeClock()
        process = Mock(pid=456)
        process.poll.return_value = None
        api = Mock()
        api.find_panel.return_value = None
        session = launch_panel(*self.args, self.display, api, spawn=Mock(return_value=process),
                               clock=fake_clock, sleep=fake_clock.sleep, timeout=.2)
        self.assertIsNone(session.hwnd)
        self.assertGreaterEqual(fake_clock.now, .2)
        self.assertLess(fake_clock.now, .3)
        api.find_panel.return_value = 123
        api.owns.return_value = False
        self.assertTrue(session.wait(sleep=fake_clock.sleep))
        api.place_panel.assert_called_once_with(123, 456, self.display.panel())

    def test_missing_browser_or_early_exit_signals_browser_fallback(self):
        fake_clock = FakeClock()
        process = Mock(pid=456)
        process.poll.return_value = 1
        api = Mock()
        session = launch_panel(*self.args, self.display, api, spawn=Mock(return_value=process),
                               clock=fake_clock, sleep=fake_clock.sleep)
        self.assertFalse(session.wait())
        api.find_panel.assert_not_called()
        with self.assertLogs("desktop_window", "ERROR"):
            self.assertFalse(launch_panel(*self.args, self.display, api,
                                         spawn=Mock(side_effect=OSError("test"))).wait())


class SplashLoopTests(unittest.TestCase):
    def test_mock_tk_splash_cleanup_on_success_and_failure(self):
        # studio.py has a Windows-only installation search; its GUI and worker are mocked here.
        try:
            import winreg  # noqa: F401
            import tkinter
        except ImportError:
            self.skipTest("Windows Tk launcher not available")
        studio = importlib.import_module("studio")

        class FakeTk:
            def __init__(self):
                self.events = []
                self.callbacks = []
                self.quitting = False
            def withdraw(self): self.events.append("hidden")
            def overrideredirect(self, _): pass
            def attributes(self, key, value): self.events.append((key,value))
            def geometry(self, _): pass
            def update_idletasks(self): pass
            def winfo_id(self): return 700
            def state(self, name): self.events.append(name)
            def after(self, _, callback): self.callbacks.append(callback)
            def quit(self): self.quitting = True
            def destroy(self): self.events.append("destroyed")
            def mainloop(self):
                for _ in range(1000):
                    if self.quitting: return
                    self.callbacks.pop(0)()
                    time.sleep(.001)
                raise AssertionError("Expected splash to close")

        display = Display(0,0,1414,853)
        for error in (None, ValueError("load error")):
            root, api = FakeTk(), Mock()
            prepare = Mock(return_value=789, side_effect=error)
            with self.subTest(error=error), patch.object(studio,"Tk",return_value=root), patch.object(tkinter,"Canvas"):
                if error is None:
                    self.assertEqual(studio.splash(prepare,api,display),789)
                else:
                    with self.assertRaisesRegex(ValueError, "load error"):
                        studio.splash(prepare,api,display)
            prepare.assert_called_once_with(display)
            self.assertEqual(root.events, ["hidden", ("-topmost", True), "normal", "destroyed"])
            self.assertEqual(api.place_splash.call_count, 2)


if __name__ == "__main__":
    unittest.main()
