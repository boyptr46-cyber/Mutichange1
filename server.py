#!/usr/bin/env python3
"""Server lokal Mutichange1 di port 1231.
Menyajikan index.html dan endpoint untuk membuka profil DuckDuckGo
langsung dari tombol di HTML, tanpa file .bat per profil.
"""
import io
import json
import os
import threading
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._json(200, {"ok": True})

    def do_GET(self):
        if urlparse(self.path).path == "/api/active":
            current = ROOT / "profiles" / "current.txt"
            name = current.read_text().strip() if current.exists() else ""
            return self._json(200, {"active": name})
        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/open-profile":
            name = (parse_qs(parsed.query).get("name") or [""])[0]
            name = re.sub(r"[^a-z0-9-]", "", name.lower())
            url = (parse_qs(parsed.query).get("url") or ["https://app.runwayml.com/signup"])[0]
            if not re.match(r"^https?://", url):
                url = "https://app.runwayml.com/signup"
            if not name:
                return self._json(400, {"ok": False, "error": "nama profil kosong"})
            launcher = ROOT / "profile-launcher.ps1"
            if sys.platform != "win32":
                return self._json(400, {"ok": False, "error": "hanya Windows"})
            length = int(self.headers.get("Content-Length") or 0)
            macros = []
            if length:
                try:
                    macros = json.loads(self.rfile.read(length) or b"[]")
                except Exception:
                    macros = []
            (ROOT / "macros.json").write_text(json.dumps(macros))
            with open(ROOT / "run.log", "a") as f:
                f.write(f"buka profil {name} -> {url}\n")
            subprocess.Popen(
                ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass",
                 "-WindowStyle", "Hidden", "-File", str(launcher),
                 "-Profile", name, "-Url", url],
                cwd=str(ROOT),
            )
            return self._json(200, {"ok": True, "profile": name})
        if parsed.path == "/api/restart":
            # Update datang: stop server lama, lalu buka lagi yang baru
            def restart():
                if sys.platform == "win32":
                    subprocess.Popen(
                        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass",
                         "-WindowStyle", "Hidden", "-Command",
                         "Start-Sleep -Seconds 2; & '" +
                         str(ROOT / "update-and-run.ps1") + "' -NoOpen"],
                        cwd=str(ROOT),
                    )
                os._exit(0)
            threading.Timer(0.5, restart).start()
            return self._json(200, {"ok": True, "restarting": True})
        if parsed.path == "/api/shutdown":
            # Jendela aplikasi ditutup = stop.bat otomatis
            threading.Timer(0.5, lambda: os._exit(0)).start()
            return self._json(200, {"ok": True, "stopping": True})
        if parsed.path == "/api/update":
            try:
                url = ("https://github.com/boyptr46-cyber/Mutichange1"
                       "/archive/refs/heads/main.zip")
                data = urllib.request.urlopen(url, timeout=30).read()
                allowed = {"index.html", "server.py", "profile-launcher.ps1", "macro-runner.ps1",
                           "README.md", "stop.bat", "run.bat", "update-and-run.ps1"}
                updated = []
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    for info in z.infolist():
                        name = Path(info.filename).name
                        if name in allowed and not info.is_dir():
                            (ROOT / name).write_bytes(z.read(info))
                            updated.append(name)
                return self._json(200, {"ok": True, "updated": updated})
            except Exception as e:
                return self._json(500, {"ok": False, "error": str(e)})
        if parsed.path == "/api/force-close":
            if sys.platform == "win32":
                subprocess.run(
                    ["powershell", "-NoProfile", "-Command",
                     "Get-Process | Where-Object { $_.ProcessName -like '*DuckDuckGo*' "
                     "-or $_.ProcessName -like '*WindowsBrowser*' } | Stop-Process -Force"],
                    cwd=str(ROOT),
                )
            return self._json(200, {"ok": True})
        return self._json(404, {"ok": False, "error": "tidak ditemukan"})


if __name__ == "__main__":
    ThreadingHTTPServer(("2.0.0.0.1", 1231), Handler).serve_forever()
