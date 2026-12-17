"""
ENERGY CONNEXION — Offline Kahoot-Style LAN Quiz Server
Zero external dependencies (Python 3 standard library only).
Serves the stage, host console, mobile login (/join), QR code SVG, and real-time SSE sync.
"""

import json
import os
import queue
import random
import socket
import sys
import threading
import time
import uuid
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from qr import make_qr_svg

PORT = int(os.environ.get("PORT", "8800"))
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))


def detect_lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        if ip and not ip.startswith("127."):
            return ip
    except Exception:
        pass
    finally:
        s.close()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127."):
                return ip
    except Exception:
        pass
    return "127.0.0.1"


class GameHub:
    def __init__(self, port: int):
        self.lock = threading.RLock()
        self.port = port
        self.lan_ip = detect_lan_ip()
        self.pin = f"{random.randint(100000, 999999)}"
        self.players: dict[str, dict] = {}
        self.stage_state: dict = {
            "screen": "home",
            "eventTitle": "ENERGY CONSERVATION WEEK",
            "companyName": "OFFICE EDITION · 2026",
            "teams": [
                {"id": 1, "name": "SOLAR SPARKS", "color": "#ffb703", "score": 0},
                {"id": 2, "name": "VOLT VIPERS", "color": "#00e5ff", "score": 0},
                {"id": 3, "name": "WIND WIZARDS", "color": "#10e88a", "score": 0},
                {"id": 4, "name": "HYDRO HEROES", "color": "#ff2e93", "score": 0},
            ],
            "currentRound": 1,
            "qIndex": 0,
            "qId": 1,
            "totalQuestions": 50,
            "mode": "turn",
            "revealStyle": "all",
            "clues": [],
            "answerRevealed": False,
            "revealedAnswer": "",
            "fact": "",
            "activeTeamId": 1,
            "buzzedTeamId": 0,
            "buzzedBy": "",
            "isPass": False,
            "lockedTeams": [],
            "solvedTeams": [],
            "buzzQueue": [],
            "timerTotal": 20,
            "timerLeft": 20,
            "timerRunning": False,
            "stakesLabel": "+10 PTS",
            "lastOutcome": None,
        }
        self.last_buzz_lock_ts = 0.0
        self.buzz_queue: list[dict] = []
        self.subscribers: list[tuple[str, queue.Queue]] = []

    def join_url(self, base_url: str = "") -> str:
        base = base_url.rstrip("/") if base_url else f"http://{self.lan_ip}:{self.port}"
        return f"{base}/join?pin={self.pin}"

    def info_payload(self, base_url: str = "") -> dict:
        with self.lock:
            base = base_url.rstrip("/") if base_url else f"http://{self.lan_ip}:{self.port}"
            url = f"{base}/join?pin={self.pin}"
            return {
                "ok": True,
                "pin": self.pin,
                "lanIp": self.lan_ip,
                "port": self.port,
                "joinUrl": url,
                "shortUrl": f"{base}/join",
                "qrSvg": make_qr_svg(url, module_px=6, quiet=3),
                "players": self.public_players(),
                "playerCount": len(self.players),
            }

    def public_players(self) -> list[dict]:
        return sorted(
            [
                {
                    "id": p["id"],
                    "name": p["name"],
                    "avatar": p["avatar"],
                    "teamId": p["teamId"],
                }
                for p in self.players.values()
            ],
            key=lambda x: (x["teamId"], x["name"].lower()),
        )

    def subscribe(self, role: str) -> queue.Queue:
        q: queue.Queue = queue.Queue(maxsize=64)
        with self.lock:
            self.subscribers.append((role, q))
        return q

    def unsubscribe(self, q: queue.Queue):
        with self.lock:
            self.subscribers = [(r, sub) for (r, sub) in self.subscribers if sub is not q]

    def broadcast(self, event: str, data: dict, target_roles: tuple[str, ...] | None = None):
        payload = f"event: {event}\ndata: {json.dumps(data)}\n\n"
        with self.lock:
            dead = []
            for role, q in self.subscribers:
                if target_roles and role not in target_roles:
                    continue
                try:
                    q.put_nowait(payload)
                except queue.Full:
                    dead.append(q)
            if dead:
                self.subscribers = [(r, sub) for (r, sub) in self.subscribers if sub not in dead]

    def join_player(self, pin: str, name: str, avatar: str, team_id: int = 0, existing_id: str = "") -> tuple[int, dict]:
        clean_pin = "".join(ch for ch in str(pin) if ch.isdigit())
        clean_name = " ".join(str(name).split())[:20]
        clean_avatar = str(avatar or "⚡")[:4]
        with self.lock:
            if clean_pin != self.pin:
                return 403, {"ok": False, "error": "Wrong Game PIN! Check the big screen."}
            if not clean_name:
                return 400, {"ok": False, "error": "Please enter your name."}

            pid = ""
            assigned_team = 0
            if existing_id and existing_id in self.players:
                pid = existing_id
                assigned_team = self.players[existing_id]["teamId"]
            else:
                # Reconnect existing player by matching name if already in lobby
                for oid, op in self.players.items():
                    if op["name"].lower() == clean_name.lower():
                        pid = oid
                        assigned_team = op["teamId"]
                        break

            if not pid:
                pid = str(uuid.uuid4())[:12]

            # Balanced random assignment across the 4 teams
            if assigned_team not in (1, 2, 3, 4):
                counts = {t: sum(1 for p in self.players.values() if p["teamId"] == t) for t in (1, 2, 3, 4)}
                min_cnt = min(counts.values())
                candidates = [t for t, c in counts.items() if c == min_cnt]
                assigned_team = random.choice(candidates)

            player = {
                "id": pid,
                "name": clean_name,
                "avatar": clean_avatar,
                "teamId": assigned_team,
                "joinedAt": time.time(),
            }
            self.players[pid] = player
            plist = self.public_players()
            state_snap = dict(self.stage_state)

        self.broadcast("players", {"players": plist})
        return 200, {"ok": True, "player": player, "players": plist, "state": state_snap}

    def shuffle_teams(self) -> list[dict]:
        with self.lock:
            pids = list(self.players.keys())
            random.shuffle(pids)
            for idx, pid in enumerate(pids):
                self.players[pid]["teamId"] = (idx % 4) + 1
            plist = self.public_players()
        self.broadcast("players", {"players": plist})
        self.broadcast("shuffled", {"players": plist}, target_roles=("player",))
        return plist

    def leave_player(self, pid: str):
        with self.lock:
            removed = self.players.pop(pid, None)
            plist = self.public_players()
        if removed:
            self.broadcast("players", {"players": plist})

    def update_stage_state(self, new_state: dict):
        with self.lock:
            prev_qid = self.stage_state.get("qId")
            # Sanitize strictly so answers/hints are never leaked to mobile clients before reveal
            allowed_keys = {
                "screen", "eventTitle", "companyName", "teams", "currentRound",
                "qIndex", "qId", "totalQuestions", "mode", "revealStyle",
                "clues", "answerRevealed", "revealedAnswer", "fact",
                "activeTeamId", "buzzedTeamId", "buzzedBy", "isPass",
                "lockedTeams", "solvedTeams", "buzzQueue", "timerTotal", "timerLeft", "timerRunning",
                "stakesLabel", "lastOutcome", "roundName", "roundCode",
                "doubleVoltage",
            }
            for k in allowed_keys:
                if k in new_state:
                    self.stage_state[k] = new_state[k]
            if not self.stage_state.get("answerRevealed"):
                self.stage_state["revealedAnswer"] = ""
                self.stage_state["fact"] = ""
            if self.stage_state.get("qId") != prev_qid or self.stage_state.get("answerRevealed"):
                self.buzz_queue = []
            else:
                locked = set(self.stage_state.get("lockedTeams") or [])
                self.buzz_queue = [b for b in self.buzz_queue if b["teamId"] not in locked]
            if "buzzQueue" not in new_state:
                self.stage_state["buzzQueue"] = list(self.buzz_queue)
            if not self.stage_state.get("buzzedTeamId"):
                self.last_buzz_lock_ts = 0.0
            snap = dict(self.stage_state)
        self.broadcast("state", snap, target_roles=("player",))

    def handle_buzz(self, pid: str, pin: str) -> tuple[int, dict]:
        with self.lock:
            if "".join(ch for ch in str(pin) if ch.isdigit()) != self.pin:
                return 403, {"ok": False, "error": "Session PIN changed. Please rejoin."}
            player = self.players.get(pid)
            if not player:
                return 401, {"ok": False, "error": "Session expired. Please log in again."}
            st = self.stage_state
            if st.get("screen") != "play":
                return 409, {"ok": False, "error": "Wait for the question to start!"}
            if st.get("answerRevealed"):
                return 409, {"ok": False, "error": "Question already finished!"}
            tid = player["teamId"]
            if tid in (st.get("lockedTeams") or []):
                return 409, {"ok": False, "error": "Your team is locked out for this question!"}
            if tid in [x.get("teamId") for x in (st.get("solvedTeams") or [])]:
                return 409, {"ok": False, "error": "Your team already scored on this question!"}
            for idx, b in enumerate(self.buzz_queue):
                if b["teamId"] == tid:
                    return 409, {"ok": False, "error": f"Your team is already #{idx + 1} in the buzz queue!"}

            now = time.time()
            pos = len(self.buzz_queue) + 1
            evt = {
                "teamId": tid,
                "playerId": pid,
                "playerName": player["name"],
                "avatar": player["avatar"],
                "ts": now,
                "position": pos,
            }
            self.buzz_queue.append(evt)
            self.stage_state["buzzQueue"] = list(self.buzz_queue)
            snap = dict(self.stage_state)
        self.broadcast("buzz_attempt", evt, target_roles=("stage",))
        self.broadcast("state", snap, target_roles=("player",))
        return 200, {"ok": True, "position": pos, "buzzed": evt}

    def handle_answer(self, pid: str, pin: str, text: str) -> tuple[int, dict]:
        clean = " ".join(str(text).split())[:64]
        with self.lock:
            if "".join(ch for ch in str(pin) if ch.isdigit()) != self.pin:
                return 403, {"ok": False, "error": "Session PIN changed. Please rejoin."}
            player = self.players.get(pid)
            if not player:
                return 401, {"ok": False, "error": "Session expired. Please log in again."}
            if not clean:
                return 400, {"ok": False, "error": "Type an answer first!"}
            st = self.stage_state
            if st.get("screen") != "play" or st.get("answerRevealed"):
                return 409, {"ok": False, "error": "Question is not open for answers."}
            tid = player["teamId"]
            if tid in (st.get("lockedTeams") or []):
                return 409, {"ok": False, "error": "Your team is locked out for this question!"}
            if tid in [x.get("teamId") for x in (st.get("solvedTeams") or [])]:
                return 409, {"ok": False, "error": "Your team already scored on this question!"}
            if st.get("buzzedTeamId") and st.get("buzzedTeamId") != tid:
                return 409, {"ok": False, "error": "Wait! Another team currently has buzz priority."}

            evt = {
                "teamId": tid,
                "playerId": pid,
                "playerName": player["name"],
                "avatar": player["avatar"],
                "text": clean,
                "qId": st.get("qId"),
                "ts": time.time(),
            }
        self.broadcast("mobile_answer", evt, target_roles=("stage",))
        return 200, {"ok": True, "submitted": clean}

    def set_pin(self, new_pin: str, base_url: str = "") -> tuple[int, dict]:
        clean = "".join(ch for ch in str(new_pin) if ch.isdigit())[:6]
        if len(clean) < 4:
            return 400, {"ok": False, "error": "PIN must be 4 to 6 digits."}
        with self.lock:
            self.pin = clean
            info = self.info_payload(base_url)
        self.broadcast("pin_updated", {"pin": clean}, target_roles=("player",))
        return 200, info

    def reset_lobby(self, rotate_pin: bool = False, base_url: str = ""):
        with self.lock:
            self.players.clear()
            if rotate_pin:
                self.pin = f"{random.randint(100000, 999999)}"
            info = self.info_payload(base_url)
        self.broadcast("players", {"players": []})
        self.broadcast("kicked", {"pin": info["pin"]}, target_roles=("player",))
        return info


HUB = GameHub(PORT)


class KahootHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def log_message(self, format, *args):
        # Quiet clean logging except errors
        if args and len(args) >= 2 and str(args[1]).startswith(("4", "5")):
            sys.stderr.write(f"[HTTP] {self.address_string()} - {format % args}\n")

    def send_json(self, status: int, data: dict):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > 262144:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def request_base_url(self) -> str:
        env_url = os.environ.get("RENDER_EXTERNAL_URL", "").strip().rstrip("/")
        if env_url:
            return env_url
        host = (self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or "").split(",")[0].strip()
        proto = (self.headers.get("X-Forwarded-Proto") or "http").split(",")[0].strip()
        if host and not host.startswith(("127.0.0.1", "localhost")):
            return f"{proto}://{host}"
        return ""

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path in ("/join", "/join/", "/play", "/mobile"):
            self.path = "/join.html"
            return super().do_GET()

        if path == "/api/info":
            return self.send_json(200, HUB.info_payload(self.request_base_url()))

        if path == "/api/events":
            qs = parse_qs(parsed.query)
            role = (qs.get("role", ["player"])[0] or "player").lower()
            q = HUB.subscribe(role)

            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()

            try:
                # Send initial state immediately
                with HUB.lock:
                    init_players = HUB.public_players()
                    init_state = dict(HUB.stage_state)
                if role == "player":
                    self.wfile.write(f"event: state\ndata: {json.dumps(init_state)}\n\n".encode("utf-8"))
                self.wfile.write(f"event: players\ndata: {json.dumps({'players': init_players})}\n\n".encode("utf-8"))
                self.wfile.flush()

                while True:
                    try:
                        msg = q.get(timeout=12)
                        self.wfile.write(msg.encode("utf-8"))
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                pass
            finally:
                HUB.unsubscribe(q)
            return

        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        body = self.read_json()

        if path == "/api/join":
            status, res = HUB.join_player(
                body.get("pin", ""),
                body.get("name", ""),
                body.get("avatar", "⚡"),
                int(body.get("teamId", 0) or 0),
                body.get("playerId", ""),
            )
            return self.send_json(status, res)

        if path == "/api/player/leave":
            HUB.leave_player(str(body.get("playerId", "")))
            return self.send_json(200, {"ok": True})

        if path == "/api/player/buzz":
            status, res = HUB.handle_buzz(body.get("playerId", ""), body.get("pin", ""))
            return self.send_json(status, res)

        if path == "/api/player/answer":
            status, res = HUB.handle_answer(body.get("playerId", ""), body.get("pin", ""), body.get("text", ""))
            return self.send_json(status, res)

        if path == "/api/stage/state":
            HUB.update_stage_state(body)
            return self.send_json(200, {"ok": True})

        if path == "/api/lobby/reset":
            info = HUB.reset_lobby(bool(body.get("rotatePin", False)), self.request_base_url())
            return self.send_json(200, info)

        if path == "/api/lobby/shuffle":
            plist = HUB.shuffle_teams()
            return self.send_json(200, {"ok": True, "players": plist})

        if path == "/api/lobby/pin":
            status, res = HUB.set_pin(body.get("pin", ""), self.request_base_url())
            return self.send_json(status, res)

        return self.send_json(404, {"ok": False, "error": "Unknown API endpoint"})


def main():
    class StrictThreadingHTTPServer(ThreadingHTTPServer):
        allow_reuse_address = False
        daemon_threads = True

    srv = None
    actual_port = PORT
    for candidate in range(PORT, PORT + 20):
        try:
            srv = StrictThreadingHTTPServer(("0.0.0.0", candidate), KahootHandler)
            actual_port = candidate
            break
        except OSError:
            continue
    if srv is None:
        raise RuntimeError(f"No free port found in range {PORT}-{PORT + 19}")

    HUB.port = actual_port
    info = HUB.info_payload()
    print("=" * 64)
    print("  ENERGY CONNEXION - KAHOOT LAN SERVER RUNNING")
    print("=" * 64)
    print(f"  Projector / Host URL : http://127.0.0.1:{actual_port}/index.html")
    print(f"  Mobile Join URL      : {info['shortUrl']}")
    print(f"  QR Direct Join URL   : {info['joinUrl']}")
    print(f"  Game PIN             : {info['pin']}")
    print("=" * 64)
    print("  Keep this window open during the show (Ctrl+C to stop).")
    sys.stdout.flush()
    if "--open" in sys.argv:
        import webbrowser
        webbrowser.open(f"http://127.0.0.1:{actual_port}/index.html")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        srv.shutdown()


if __name__ == "__main__":
    main()
