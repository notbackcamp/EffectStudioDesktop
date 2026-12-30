"""Position only this Effect Studio launch's Windows and manage the splash."""
from __future__ import annotations

import ctypes as C
from ctypes import wintypes as W
from dataclasses import dataclass
import logging
from pathlib import Path
import subprocess
import time

# https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setwindowpos
_NOACTIVATE = 0x0010
_NOOWNERZORDER = 0x0200
_TOPMOST = -1
_NOTOPMOST = -2
_RESTORE_NOACTIVATE = 4
_GWL_EXSTYLE = -20
_WS_EX_NOACTIVATE = 0x08000000
_WS_EX_TOOLWINDOW = 0x80
_GA_ROOT = 2
_MONITOR_NEAREST = 2

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class Display:
    left: int
    top: int
    right: int
    bottom: int
    scale: float = 1.0

    def centered(self, width: int, height: int) -> tuple[int, int, int, int]:
        available_w = max(1, self.right - self.left)
        available_h = max(1, self.bottom - self.top)
        width = min(available_w, max(1, width))
        height = min(available_h, max(1, height))
        return (
            self.left + (available_w - width) // 2,
            self.top + (available_h - height) // 2,
            width,
            height,
        )

    def panel(self) -> tuple[int, int, int, int]:
        return self.centered(
            min(round((self.right - self.left) * .80), round(1320 * self.scale)),
            min(round((self.bottom - self.top) * .85), round(860 * self.scale)),
        )

    def splash(self) -> tuple[int, int, int, int]:
        return self.centered(round(420 * self.scale), round(148 * self.scale))


class _MonitorInfo(C.Structure):
    _fields_ = [
        ("cbSize", W.DWORD),
        ("rcMonitor", W.RECT),
        ("rcWork", W.RECT),
        ("dwFlags", W.DWORD),
    ]


class _WindowPlacement(C.Structure):
    _fields_ = [
        ("length", W.UINT),
        ("flags", W.UINT),
        ("showCmd", W.UINT),
        ("ptMinPosition", W.POINT),
        ("ptMaxPosition", W.POINT),
        ("rcNormalPosition", W.RECT),
    ]


class Windows:
    @classmethod
    def available(cls) -> Windows | None:
        try:
            return cls()
        except (AttributeError, OSError):
            return None

    def __init__(self) -> None:
        u = C.WinDLL("user32", use_last_error=True)
        self._enum_callback = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)

        def bind(name, result, *args):
            f = getattr(u, name)
            f.argtypes = args
            f.restype = result
            setattr(self, "_" + name, f)

        bind("GetCursorPos", W.BOOL, C.POINTER(W.POINT))
        bind("MonitorFromPoint", W.HMONITOR, W.POINT, W.DWORD)
        bind("GetMonitorInfoW", W.BOOL, W.HMONITOR, C.POINTER(_MonitorInfo))
        bind("GetAncestor", W.HWND, W.HWND, W.UINT)
        bind("GetWindowLongW", W.LONG, W.HWND, C.c_int)
        bind("SetWindowLongW", W.LONG, W.HWND, C.c_int, W.LONG)
        bind("SetWindowPos", W.BOOL, W.HWND, W.HWND, C.c_int, C.c_int, C.c_int, C.c_int, W.UINT)
        bind("EnumWindows", W.BOOL, self._enum_callback, W.LPARAM)
        bind("IsWindowVisible", W.BOOL, W.HWND)
        bind("IsIconic", W.BOOL, W.HWND)
        bind("IsZoomed", W.BOOL, W.HWND)
        bind("GetWindow", W.HWND, W.HWND, W.UINT)
        bind("GetClassNameW", C.c_int, W.HWND, W.LPWSTR, C.c_int)
        bind("GetWindowThreadProcessId", W.DWORD, W.HWND, C.POINTER(W.DWORD))
        bind("GetWindowPlacement", W.BOOL, W.HWND, C.POINTER(_WindowPlacement))
        bind("SetWindowPlacement", W.BOOL, W.HWND, C.POINTER(_WindowPlacement))

        try:
            bind("SetProcessDpiAwarenessContext", W.BOOL, W.HANDLE)
        except AttributeError:
            self._SetProcessDpiAwarenessContext = None
        try:
            shcore = C.WinDLL("shcore", use_last_error=True)
            dpi = shcore.GetDpiForMonitor
            dpi.restype = W.LONG  # HRESULT
            dpi.argtypes = (W.HMONITOR, C.c_int, C.POINTER(W.UINT), C.POINTER(W.UINT))
            self._monitor_dpi = dpi
        except (OSError, AttributeError):
            self._monitor_dpi = None

    def enable_monitor_dpi(self) -> None:
        # Before creating any Tk HWND; false also means the host already chose a mode.
        if self._SetProcessDpiAwarenessContext is not None:
            self._SetProcessDpiAwarenessContext(-4)  # PER_MONITOR_AWARE_V2

    def display_at_cursor(self) -> Display | None:
        cursor = W.POINT()
        # The primary monitor is a safe fallback when cursor data is unavailable.
        self._GetCursorPos(C.byref(cursor))
        monitor = self._MonitorFromPoint(cursor, _MONITOR_NEAREST)
        info = _MonitorInfo()
        info.cbSize = C.sizeof(info)
        if not monitor or not self._GetMonitorInfoW(monitor, C.byref(info)):
            return None
        dpi_x, dpi_y = W.UINT(96), W.UINT(96)
        if self._monitor_dpi is not None:
            if self._monitor_dpi(monitor, 0, C.byref(dpi_x), C.byref(dpi_y)) != 0:
                dpi_x.value = 96
        area = info.rcWork
        return Display(area.left, area.top, area.right, area.bottom, max(.75, min(4., dpi_x.value / 96)))

    def place_splash(self, inner_hwnd: int, rect: tuple[int, int, int, int]) -> None:
        hwnd = self._GetAncestor(inner_hwnd, _GA_ROOT) or inner_hwnd
        style = self._GetWindowLongW(hwnd, _GWL_EXSTYLE)
        self._SetWindowLongW(hwnd, _GWL_EXSTYLE, style | _WS_EX_NOACTIVATE | _WS_EX_TOOLWINDOW)
        self._SetWindowPos(hwnd, _TOPMOST, *rect, _NOACTIVATE | _NOOWNERZORDER)

    def owns(self, hwnd: int, pid: int) -> bool:
        owner = W.DWORD()
        return bool(self._GetWindowThreadProcessId(hwnd, C.byref(owner))) and owner.value == pid

    def find_panel(self, pid: int) -> int | None:
        found = None

        @self._enum_callback
        def visit(hwnd, _):
            nonlocal found
            # This exact process; never resize a pre-existing window or unrelated browser.
            if not self.owns(hwnd, pid) or not self._IsWindowVisible(hwnd) or self._GetWindow(hwnd, 4):
                return True
            name = C.create_unicode_buffer(80)
            self._GetClassNameW(hwnd, name, len(name))
            if name.value == "Chrome_WidgetWin_1":
                found = hwnd
                return False
            return True

        self._EnumWindows(visit, 0)
        return found

    def place_panel(self, hwnd: int, pid: int, rect: tuple[int, int, int, int]) -> None:
        if not self.owns(hwnd, pid):
            return
        if self._IsZoomed(hwnd) or self._IsIconic(hwnd):
            placement = _WindowPlacement()
            placement.length = C.sizeof(placement)
            if self._GetWindowPlacement(hwnd, C.byref(placement)):
                placement.flags = 0
                placement.showCmd = _RESTORE_NOACTIVATE
                self._SetWindowPlacement(hwnd, C.byref(placement))
        self._SetWindowPos(hwnd, _NOTOPMOST, *rect, _NOACTIVATE | _NOOWNERZORDER)


def browser_args(edge: Path, url: str, profile: Path, display: Display) -> list[str]:
    x, y, width, height = display.panel()
    scale = display.scale  # Chromium's startup bounds use logical units.
    return [
        str(edge), "--app=" + url, "--user-data-dir=" + str(profile),
        "--no-first-run", "--no-default-browser-check", "--disable-background-mode",
        f"--window-size={max(1,round(width / scale))},{max(1,round(height / scale))}",
        f"--window-position={round(x / scale)},{round(y / scale)}",
    ]


@dataclass
class PanelSession:
    process: subprocess.Popen | None
    windows: Windows | None
    hwnd: int | None = None
    rect: tuple[int, int, int, int] | None = None

    def wait(self, *, sleep=time.sleep) -> bool:
        """Return False if this launch couldn't show a window and needs the browser fallback."""
        if self.process is None:
            return False
        if self.windows is None:
            return self.process.wait() == 0
        # Slow startups shouldn't pin the loader. Continue watching without putting
        # another window over the user's work once its bounded wait has passed.
        while self.hwnd is None and self.process.poll() is None:
            self.hwnd = self.windows.find_panel(self.process.pid)
            if self.hwnd is None:
                sleep(.25)
            elif self.rect is not None:
                self.windows.place_panel(self.hwnd, self.process.pid, self.rect)
        if self.hwnd is None:
            return False
        # The renderer or background helpers can outlive the panel, so watch this exact HWND.
        while self.process.poll() is None and self.windows.owns(self.hwnd, self.process.pid):
            sleep(.25)
        return True


def launch_panel(
    edge: Path, url: str, profile: Path, display: Display, windows: Windows | None,
    *, spawn=subprocess.Popen, clock=time.monotonic, sleep=time.sleep, timeout=10.0,
) -> PanelSession:
    """Start the app window, keep the loader until it is visible or a bounded wait elapses."""
    try:
        process = spawn(browser_args(edge, url, profile, display))
    except OSError:
        log.exception("Couldn't launch Chromium app mode")
        return PanelSession(None, windows)
    session = PanelSession(process, windows, rect=display.panel())

    if windows is None:
        return session
    stop = clock() + timeout
    while clock() < stop:
        if process.poll() is not None:
            log.warning("Chromium exited before creating this instance's window")
            return PanelSession(None, windows)
        hwnd = windows.find_panel(process.pid)
        if hwnd:
            windows.place_panel(hwnd, process.pid, session.rect)
            session.hwnd = hwnd
            return session
        sleep(.05)
    return session
