"""
EXECUTORS JR Official Website — Optional Python (Flask) Server for Render Deployment.
Serves the static frontend AND provides a real-time JSON API (/api/data)
so Elder edits sync instantly to all Members across devices.
"""

import json
import os
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = Path(__file__).resolve().parent / "guild_data.json"

AUTHORIZED_ELDERS = {
    "ex kenzo",
    "ex bena",
    "ex manika",
    "ex nova",
    "ex t4t",
    "ex reborn",
}
ELDER_PASSWORD = os.environ.get("EXJR_ELDER_PASSWORD", "EXJR2026")

app = Flask(__name__, static_folder=str(ROOT_DIR), static_url_path="")
CORS(app)


def read_store():
    if DATA_FILE.exists():
        try:
            return json.loads(DATA_FILE.read_text(encoding="utf-8"))
        except Exception:
            return None
    return None


def write_store(payload):
    DATA_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


@app.route("/")
def serve_index():
    return send_from_directory(ROOT_DIR, "index.html")


@app.route("/api/data", methods=["GET", "POST"])
def api_data():
    if request.method == "GET":
        return jsonify({"ok": True, "data": read_store()})

    body = request.get_json(force=True, silent=True) or {}
    elder = str(body.get("elder", "")).strip().lower()
    password = str(body.get("password", ""))

    if elder not in AUTHORIZED_ELDERS or password != ELDER_PASSWORD:
        return jsonify({"ok": False, "error": "Unauthorized Elder credentials"}), 403

    payload = body.get("data")
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "Invalid data payload"}), 400

    write_store(payload)
    return jsonify({"ok": True, "updatedAt": payload.get("updatedAt")})


@app.route("/<path:filename>")
def serve_static(filename):
    return send_from_directory(ROOT_DIR, filename)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
