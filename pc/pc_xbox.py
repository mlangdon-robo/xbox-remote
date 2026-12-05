"""Send Xbox controller events to the Doosan Xbox Remote listener.

The controller must be connected before this script starts. Install the
dependency with: pip install -r requirements.txt
"""

import argparse
import socket
import threading
import time

from inputs import get_gamepad


TRIGGER_THRESHOLD = 200


class XboxClient:
    def __init__(self, host, port):
        self.host = host
        self.port = port
        self._lock = threading.Lock()
        self._sock = None
        self._held = {}
        self._thread = threading.Thread(target=self._monitor, daemon=True)

    def start(self):
        self._sock = self._connect()
        self._send("ping()")
        self._thread.start()

    def _connect(self):
        while True:
            try:
                print(f"Connecting to {self.host}:{self.port}")
                sock = socket.create_connection((self.host, self.port), timeout=5)
                sock.settimeout(None)
                print("Connected")
                return sock
            except OSError as exc:
                print(f"Waiting for the robot listener ({exc})")
                time.sleep(2)

    def _send(self, command):
        payload = command.encode("ascii")
        with self._lock:
            try:
                self._sock.sendall(payload)
                print(command)
            except OSError as exc:
                print(f"Send failed ({exc}), reconnecting")
                self._sock = self._connect()
                self._sock.sendall(payload)
                print(command)

    def _hold(self, name, command):
        if command:
            self._held[name] = command
            self._send(command)
            return
        self._held.pop(name, None)
        if self._held:
            self._send(next(reversed(self._held.values())))
        else:
            self._send("stop_motion()")

    def _monitor(self):
        while True:
            try:
                events = get_gamepad()
            except Exception as exc:
                print(f"Controller read failed ({exc}). Plug in the Xbox controller.")
                time.sleep(2)
                continue
            for event in events:
                self._handle(event.code, event.state)

    def _handle(self, code, state):
        if code == "ABS_HAT0Y":
            if state > 0:
                self._hold("hat_y", "down()")
            elif state < 0:
                self._hold("hat_y", "up()")
            else:
                self._hold("hat_y", None)
        elif code == "ABS_HAT0X":
            if state > 0:
                self._hold("hat_x", "right()")
            elif state < 0:
                self._hold("hat_x", "left()")
            else:
                self._hold("hat_x", None)
        elif code == "BTN_TL":
            self._hold("lb", "t_increase()" if state > 0 else None)
        elif code == "BTN_TR":
            self._hold("rb", "t_decrease()" if state > 0 else None)
        elif code == "ABS_Z":
            self._hold("lt", "r_decrease()" if int(state / TRIGGER_THRESHOLD) > 0 else None)
        elif code == "ABS_RZ":
            self._hold("rt", "r_increase()" if int(state / TRIGGER_THRESHOLD) > 0 else None)
        elif code == "BTN_SOUTH":
            self._hold("a", "zoom_out()" if state > 0 else None)
        elif code == "BTN_EAST":
            self._hold("b", "zoom_in()" if state > 0 else None)
        elif code == "BTN_SELECT" and state > 0:
            self._send("toggle_fixed_position()")
        elif code == "BTN_NORTH" and state > 0:
            self._send("increase_speed()")
        elif code == "BTN_WEST" and state > 0:
            self._send("decrease_speed()")
        elif code == "BTN_START" and state > 0:
            self._send("crazy_zoom()")


def main():
    parser = argparse.ArgumentParser(description="Drive a Doosan robot from an Xbox controller.")
    parser.add_argument("--ip", default="192.168.137.50", help="Robot controller IP")
    parser.add_argument("--port", type=int, default=9225, help="Port opened by the Xbox Remote task")
    args = parser.parse_args()
    client = XboxClient(args.ip, args.port)
    client.start()
    while True:
        time.sleep(1)


if __name__ == "__main__":
    main()
