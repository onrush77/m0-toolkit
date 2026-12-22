"""Preme una combinazione reale con XTEST: keys.py alt shift s"""
import ctypes, ctypes.util, sys, time

x11 = ctypes.CDLL(ctypes.util.find_library("X11"))
xtst = ctypes.CDLL(ctypes.util.find_library("Xtst"))
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XStringToKeysym.restype = ctypes.c_ulong
x11.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
xtst.XTestFakeKeyEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
x11.XFlush.argtypes = [ctypes.c_void_p]
display = x11.XOpenDisplay(None)

# Senza window manager nessuno assegna il focus: lo si dà alla finestra più grande.
Window = ctypes.c_ulong
x11.XDefaultRootWindow.argtypes = [ctypes.c_void_p]
x11.XDefaultRootWindow.restype = Window
x11.XQueryTree.argtypes = [ctypes.c_void_p, Window] + [ctypes.c_void_p] * 4
x11.XGetGeometry.argtypes = [ctypes.c_void_p, Window] + [ctypes.c_void_p] * 7
x11.XGetInputFocus.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p]
x11.XSetInputFocus.argtypes = [ctypes.c_void_p, Window, ctypes.c_int, ctypes.c_ulong]
x11.XSync.argtypes = [ctypes.c_void_p, ctypes.c_int]
HANDLER = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p)
ignore_errors = HANDLER(lambda _d, _e: 0)
x11.XSetErrorHandler(ignore_errors)

focused, revert = Window(), ctypes.c_int()
x11.XGetInputFocus(display, ctypes.byref(focused), ctypes.byref(revert))
if focused.value <= 1:
    root, parent, count = Window(), Window(), ctypes.c_uint()
    children = ctypes.POINTER(Window)()
    x11.XQueryTree(display, x11.XDefaultRootWindow(display), ctypes.byref(root), ctypes.byref(parent),
                   ctypes.byref(children), ctypes.byref(count))

    def area(window):
        g = [Window(), ctypes.c_int(), ctypes.c_int()] + [ctypes.c_uint() for _ in range(4)]
        x11.XGetGeometry(display, window, *[ctypes.byref(v) for v in g])
        return g[3].value * g[4].value

    biggest = max((children[i] for i in range(count.value)), key=area)
    x11.XSetInputFocus(display, biggest, 1, 0)
    x11.XSync(display, 0)
    print("focus assegnato", focused.value, "->", hex(biggest), area(biggest))
    time.sleep(0.4)

names = {"alt": b"Alt_L", "shift": b"Shift_L", "ctrl": b"Control_L"}
codes = [x11.XKeysymToKeycode(display, x11.XStringToKeysym(names.get(k, k.encode()))) for k in sys.argv[1:]]
for down, sequence in ((1, codes), (0, codes[::-1])):
    for code in sequence:
        xtst.XTestFakeKeyEvent(display, code, down, 0)
        x11.XFlush(display)
        time.sleep(0.04)
