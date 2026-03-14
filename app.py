import os
import sqlite3
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from datetime import datetime, timedelta, date
from functools import wraps

from flask import Flask, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv
from apscheduler.schedulers.background import BackgroundScheduler
import bcrypt

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "immunization-secret-key-2024")
CORS(app, supports_credentials=True, origins=["http://localhost:5173", "http://127.0.0.1:5173"])

DB_PATH = os.path.join(os.path.dirname(__file__), "immunization.db")

WHO_VACCINES = [
    {"name": "BCG",         "weeks": 0},
    {"name": "Hepatitis B", "weeks": 0},
    {"name": "OPV",         "weeks": 6},
    {"name": "DPT",         "weeks": 6},
    {"name": "Hib",         "weeks": 6},
    {"name": "MMR",         "weeks": 36},
    {"name": "Typhoid",     "weeks": 104},
]

# ─── Database ──────────────────────────────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS parents (
            id                 INTEGER PRIMARY KEY AUTOINCREMENT,
            name               TEXT    NOT NULL,
            email              TEXT    UNIQUE NOT NULL,
            phone              TEXT    NOT NULL,
            password           TEXT    NOT NULL,
            is_deleted         INTEGER DEFAULT 0,
            deleted_at         DATETIME,
            notify_sms         INTEGER DEFAULT 1,
            notify_email       INTEGER DEFAULT 1,
            notify_call        INTEGER DEFAULT 0,
            created_at         DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Migrate existing table — add new columns if missing
    existing = [row[1] for row in c.execute("PRAGMA table_info(parents)").fetchall()]
    for col, default in [
        ("is_deleted",   "INTEGER DEFAULT 0"),
        ("deleted_at",   "DATETIME"),
        ("notify_sms",   "INTEGER DEFAULT 1"),
        ("notify_email", "INTEGER DEFAULT 1"),
        ("notify_call",  "INTEGER DEFAULT 0"),
    ]:
        if col not in existing:
            c.execute(f"ALTER TABLE parents ADD COLUMN {col} {default}")

    c.execute("""
        CREATE TABLE IF NOT EXISTS children (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            parent_id     INTEGER NOT NULL,
            name          TEXT    NOT NULL,
            dob           DATE    NOT NULL,
            gender        TEXT,
            is_deprecated INTEGER DEFAULT 0,
            created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (parent_id) REFERENCES parents(id)
        )
    """)
    existing = [row[1] for row in c.execute("PRAGMA table_info(children)").fetchall()]
    if "is_deprecated" not in existing:
        c.execute("ALTER TABLE children ADD COLUMN is_deprecated INTEGER DEFAULT 0")

    c.execute("""
        CREATE TABLE IF NOT EXISTS vaccine_records (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            child_id      INTEGER NOT NULL,
            vaccine_name  TEXT    NOT NULL,
            due_date      DATE    NOT NULL,
            completed     INTEGER DEFAULT 0,
            completed_at  DATETIME,
            sms_sent      INTEGER DEFAULT 0,
            call_made     INTEGER DEFAULT 0,
            email_sent    INTEGER DEFAULT 0,
            is_deprecated INTEGER DEFAULT 0,
            FOREIGN KEY (child_id) REFERENCES children(id)
        )
    """)
    existing = [row[1] for row in c.execute("PRAGMA table_info(vaccine_records)").fetchall()]
    for col, default in [
        ("is_deprecated", "INTEGER DEFAULT 0"),
        ("email_sent",    "INTEGER DEFAULT 0"),
    ]:
        if col not in existing:
            c.execute(f"ALTER TABLE vaccine_records ADD COLUMN {col} {default}")

    c.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            parent_id  INTEGER NOT NULL,
            message    TEXT    NOT NULL,
            is_read    INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (parent_id) REFERENCES parents(id)
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS admins (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)
    admin_pw = bcrypt.hashpw(b"admin123", bcrypt.gensalt()).decode()
    c.execute("INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)", ("admin", admin_pw))

    conn.commit()
    conn.close()

# ─── Auth Decorators ───────────────────────────────────────────────────────────
def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "parent_id" not in session:
            return jsonify({"error": "Unauthorized"}), 401
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "admin_id" not in session:
            return jsonify({"error": "Unauthorized"}), 401
        return f(*args, **kwargs)
    return decorated

# ─── Gmail Email Helper ────────────────────────────────────────────────────────
def send_email(to_email, to_name, child_name, vaccine_name, due_date, is_overdue=False):
    try:
        gmail_user = os.environ.get("GMAIL_USER")
        gmail_pass = os.environ.get("GMAIL_APP_PASSWORD")
        if not all([gmail_user, gmail_pass]):
            print("Gmail credentials not configured")
            return False

        subject = f"💉 Vaccine {'Overdue' if is_overdue else 'Due Today'}: {vaccine_name} for {child_name}"
        color   = "#ef4444" if is_overdue else "#0d9488"
        label   = "OVERDUE"  if is_overdue else "DUE TODAY"
        urgency = "This vaccine is OVERDUE. Please visit immediately." if is_overdue else "Please visit your nearest health center today."

        plain = (
            f"Dear {to_name},\n\n"
            f"Your child {child_name}'s {vaccine_name} vaccine is due on {due_date}.\n\n"
            f"{urgency}\n\n- ImmunizeTrack Team"
        )

        html = f"""<!DOCTYPE html>
<html><head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f0fdfa;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdfa;padding:32px 16px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
  <tr><td style="background:{color};padding:32px;text-align:center;">
    <div style="font-size:48px;margin-bottom:8px;">💉</div>
    <h1 style="color:white;margin:0;font-size:24px;font-weight:700;">ImmunizeTrack</h1>
    <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:14px;">Child Immunization Management System</p>
  </td></tr>
  <tr><td style="padding:24px 32px 0;text-align:center;">
    <span style="background:{color};color:white;font-size:12px;font-weight:700;padding:6px 16px;border-radius:999px;letter-spacing:1px;">🔔 VACCINE {label}</span>
  </td></tr>
  <tr><td style="padding:24px 32px;">
    <p style="color:#334155;font-size:16px;margin:0 0 16px;">Dear <strong>{to_name}</strong>,</p>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 24px;">This is an important reminder from ImmunizeTrack regarding your child's vaccination schedule.</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:24px;">
      <tr><td style="padding:20px 24px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Child</td>
            <td style="padding:6px 0;color:#1e293b;font-size:15px;font-weight:600;text-align:right;">{child_name}</td>
          </tr>
          <tr><td colspan="2" style="border-bottom:1px solid #e2e8f0;height:1px;padding:0;"></td></tr>
          <tr>
            <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Vaccine</td>
            <td style="padding:6px 0;color:{color};font-size:15px;font-weight:700;text-align:right;">{vaccine_name}</td>
          </tr>
          <tr><td colspan="2" style="border-bottom:1px solid #e2e8f0;height:1px;padding:0;"></td></tr>
          <tr>
            <td style="padding:6px 0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Due Date</td>
            <td style="padding:6px 0;color:#1e293b;font-size:15px;font-weight:600;text-align:right;">{due_date}</td>
          </tr>
        </table>
      </td></tr>
    </table>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:{'#fef2f2' if is_overdue else '#f0fdfa'};border-left:4px solid {color};border-radius:0 8px 8px 0;margin-bottom:24px;">
      <tr><td style="padding:14px 18px;color:{'#991b1b' if is_overdue else '#134e4a'};font-size:14px;line-height:1.6;">⚠️ <strong>{urgency}</strong></td></tr>
    </table>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:24px;">
      <tr><td style="padding:16px 20px;">
        <p style="color:#334155;font-size:14px;font-weight:700;margin:0 0 10px;">📋 What to bring:</p>
        <ul style="color:#475569;font-size:14px;margin:0;padding-left:20px;line-height:2;">
          <li>Child's vaccination booklet / card</li>
          <li>This email as reference</li>
          <li>Any previous medical records</li>
        </ul>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="background:#f8fafc;padding:20px 32px;text-align:center;border-top:1px solid #e2e8f0;">
    <p style="color:#94a3b8;font-size:12px;margin:0;">Sent by <strong>ImmunizeTrack</strong>. Do not reply to this email.</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>"""

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"ImmunizeTrack <{gmail_user}>"
        msg["To"]      = to_email
        msg.attach(MIMEText(plain, "plain"))
        msg.attach(MIMEText(html, "html"))

        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(gmail_user, gmail_pass)
            server.sendmail(gmail_user, to_email, msg.as_string())
        print(f"Email sent to {to_email}")
        return True
    except Exception as e:
        print(f"Email error: {e}")
        return False

# ─── Twilio Helpers ────────────────────────────────────────────────────────────
def send_sms(to_phone, message):
    try:
        from twilio.rest import Client
        sid   = os.environ.get("TWILIO_SID")
        auth  = os.environ.get("TWILIO_AUTH")
        phone = os.environ.get("TWILIO_PHONE")
        if not all([sid, auth, phone]):
            print("Twilio credentials not configured"); return False
        Client(sid, auth).messages.create(body=message, from_=phone, to=to_phone)
        return True
    except Exception as e:
        print(f"SMS error: {e}"); return False

def make_call(to_phone, child_name, vaccine_name, due_date, record_id=None):
    try:
        from twilio.rest import Client
        from twilio.twiml.voice_response import VoiceResponse, Gather
        from urllib.parse import urlencode
        sid      = os.environ.get("TWILIO_SID")
        auth     = os.environ.get("TWILIO_AUTH")
        phone    = os.environ.get("TWILIO_PHONE")
        base_url = os.environ.get("BASE_URL", "http://localhost:5000").rstrip("/")
        if not all([sid, auth, phone]):
            print("Twilio credentials not configured"); return False

        params = urlencode({
            "child":     child_name,
            "vaccine":   vaccine_name,
            "due":       due_date,
            "record_id": record_id or ""
        })
        twiml  = VoiceResponse()
        gather = Gather(
            num_digits=1,
            action=f"{base_url}/api/call/response?{params}",
            method="POST",
            timeout=10
        )
        gather.say(
            f"Hello. This is an important health reminder from ImmunizeTrack. "
            f"Your child, {child_name}, is due for the {vaccine_name} vaccine on {due_date}. "
            f"Press 1 if you have received the vaccine and want to mark it as complete. "
            f"Press 2 if you have queries and want to speak to an agent. "
            f"Press 3 to hear this message again. "
            f"Press 4 to request a callback from our clinic.",
            voice="alice"
        )
        twiml.append(gather)
        twiml.say(
            "We did not receive any input. "
            "Please call your health center directly or visit us at your earliest convenience. Goodbye.",
            voice="alice"
        )
        Client(sid, auth).calls.create(twiml=str(twiml), from_=phone, to=to_phone)
        return True
    except Exception as e:
        print(f"Call error: {e}"); return False

# ─── Twilio Call Response Webhook ─────────────────────────────────────────────
@app.route("/api/call/response", methods=["GET", "POST"])
def call_response():
    """Twilio hits this endpoint after the caller presses a digit."""
    from twilio.twiml.voice_response import VoiceResponse, Gather, Dial
    from urllib.parse import urlencode

    digit     = request.values.get("Digits", "")
    child     = request.values.get("child",     "your child")
    vaccine   = request.values.get("vaccine",   "the vaccine")
    due       = request.values.get("due",       "today")
    caller    = request.values.get("From",      "unknown")
    record_id = request.values.get("record_id", "")
    base_url  = os.environ.get("BASE_URL", "http://localhost:5000").rstrip("/")
    twiml     = VoiceResponse()

    # ── Press 1 — Mark vaccine as complete ────────────────────────────────────
    if digit == "1":
        marked = False
        if record_id:
            try:
                conn = get_db()
                conn.execute(
                    "UPDATE vaccine_records SET completed=1, completed_at=? WHERE id=?",
                    (datetime.now().isoformat(), int(record_id))
                )
                conn.commit()
                conn.close()
                marked = True
                print(f"[CALL RESPONSE] MARKED COMPLETE — Record: {record_id} | Caller: {caller} | Child: {child} | Vaccine: {vaccine}")
            except Exception as e:
                print(f"[CALL RESPONSE] Failed to mark complete: {e}")
        if marked:
            twiml.say(
                f"Thank you. We have marked {child}'s {vaccine} vaccine as completed in our system. "
                f"Great job keeping your child protected. Stay healthy. Goodbye.",
                voice="alice"
            )
        else:
            twiml.say(
                f"Thank you for confirming that {child} has received the {vaccine} vaccine. "
                f"Please also update the record through our portal. Stay healthy. Goodbye.",
                voice="alice"
            )

    # ── Press 2 — Connect to agent ─────────────────────────────────────────────
    elif digit == "2":
        clinic_phone = os.environ.get("CLINIC_PHONE")
        print(f"[CALL RESPONSE] CONNECT TO AGENT — Caller: {caller} | Child: {child} | Vaccine: {vaccine} | Clinic: {clinic_phone}")
        if clinic_phone:
            twiml.say(
                "Please hold while we connect you to one of our agents who will be happy to assist you.",
                voice="alice"
            )
            dial = Dial()
            dial.number(clinic_phone)
            twiml.append(dial)
            twiml.say(
                "We are sorry, our agents are currently unavailable. "
                "Please try calling us directly. Goodbye.",
                voice="alice"
            )
        else:
            print("[CALL RESPONSE] CLINIC_PHONE not set in .env")
            twiml.say(
                "We are sorry, our agent line is currently unavailable. "
                "Please call your health center directly. Goodbye.",
                voice="alice"
            )

    # ── Press 3 — Repeat the message ──────────────────────────────────────────
    elif digit == "3":
        print(f"[CALL RESPONSE] REPEAT MESSAGE — Caller: {caller} | Child: {child} | Vaccine: {vaccine}")
        params = urlencode({"child": child, "vaccine": vaccine, "due": due, "record_id": record_id})
        gather = Gather(
            num_digits=1,
            action=f"{base_url}/api/call/response?{params}",
            method="POST",
            timeout=10
        )
        gather.say(
            f"Hello. This is an important health reminder from ImmunizeTrack. "
            f"Your child, {child}, is due for the {vaccine} vaccine on {due}. "
            f"Press 1 if you have received the vaccine and want to mark it as complete. "
            f"Press 2 if you have queries and want to speak to an agent. "
            f"Press 3 to hear this message again. "
            f"Press 4 to request a callback from our clinic.",
            voice="alice"
        )
        twiml.append(gather)
        twiml.say("We did not receive any input. Goodbye.", voice="alice")

    # ── Press 4 — Request a callback ──────────────────────────────────────────
    elif digit == "4":
        print(f"[CALL RESPONSE] CALLBACK REQUESTED — Caller: {caller} | Child: {child} | Vaccine: {vaccine}")
        send_sms(caller,
            f"CALLBACK REQUESTED\n"
            f"Dear Parent of {child}, we have received your callback request "
            f"regarding the {vaccine} vaccine due on {due}. "
            f"Our clinic will call you back shortly. Thank you. - ImmunizeTrack"
        )
        clinic_phone = os.environ.get("CLINIC_PHONE")
        if clinic_phone:
            send_sms(clinic_phone,
                f"CALLBACK NEEDED: Parent of {child} requested a callback. "
                f"Vaccine: {vaccine} | Due: {due} | Parent phone: {caller}. "
                f"Please call them back. - ImmunizeTrack"
            )
            print(f"[CALL RESPONSE] Clinic notified at {clinic_phone}")
        twiml.say(
            f"Your callback request has been registered. "
            f"Our clinic will call you back shortly regarding {child}'s {vaccine} vaccine. "
            f"You will also receive a confirmation text message. Thank you. Goodbye.",
            voice="alice"
        )

    # ── Any other key — End call politely ─────────────────────────────────────
    else:
        print(f"[CALL RESPONSE] OTHER INPUT '{digit}' — Caller: {caller} | Child: {child} | Vaccine: {vaccine}")
        twiml.say(
            f"Thank you for listening. Please remember that {child}'s {vaccine} vaccine is due on {due}. "
            f"Visit your nearest health center at your earliest convenience. Stay healthy. Goodbye.",
            voice="alice"
        )

    return str(twiml), 200, {"Content-Type": "text/xml"}

# ─── Scheduler ─────────────────────────────────────────────────────────────────
def send_reminders():
    print(f"[{datetime.now()}] Running daily reminder job...")
    conn = get_db()
    c    = conn.cursor()
    today = date.today()
    in_7  = today + timedelta(days=7)
    in_1  = today + timedelta(days=1)

    base_query = """
        SELECT vr.id, vr.vaccine_name, vr.due_date,
               ch.name as child_name,
               p.name as parent_name, p.phone, p.email,
               p.notify_sms, p.notify_email, p.notify_call
        FROM vaccine_records vr
        JOIN children ch ON vr.child_id = ch.id
        JOIN parents p ON ch.parent_id = p.id
        WHERE vr.due_date = ? AND vr.completed = 0
          AND vr.is_deprecated = 0 AND p.is_deleted = 0
    """

    # 7-day reminders — SMS only (if opted in)
    for row in c.execute(base_query, (in_7.isoformat(),)).fetchall():
        if row["notify_sms"]:
            send_sms(row['phone'],
                f"📅 VACCINE REMINDER\nDear Parent, {row['child_name']}'s "
                f"{row['vaccine_name']} vaccine is due in 7 days on {row['due_date']}. "
                f"Please schedule an appointment. - ImmunizeTrack"
            )

    # 1-day reminders — SMS only (if opted in)
    for row in c.execute(base_query, (in_1.isoformat(),)).fetchall():
        if row["notify_sms"]:
            send_sms(row['phone'],
                f"⚠️ URGENT: {row['child_name']}'s {row['vaccine_name']} vaccine is due TOMORROW "
                f"({row['due_date']}). Please visit your health center. - ImmunizeTrack"
            )

    # Due today — respect each parent's preferences
    for row in c.execute(base_query, (today.isoformat(),)).fetchall():
        sms_ok   = False
        call_ok  = False
        email_ok = False

        if row["notify_sms"]:
            sms_ok = send_sms(row['phone'],
                f"🚨 VACCINE DUE TODAY: {row['child_name']}'s {row['vaccine_name']} "
                f"vaccine is due TODAY ({row['due_date']}). Visit your health center immediately. - ImmunizeTrack"
            )
        if row["notify_call"]:
            call_ok = make_call(row['phone'], row['child_name'], row['vaccine_name'], row['due_date'], record_id=row['id'])
        if row["notify_email"]:
            email_ok = send_email(
                to_email=row['email'], to_name=row['parent_name'],
                child_name=row['child_name'], vaccine_name=row['vaccine_name'],
                due_date=row['due_date']
            )

        c.execute(
            "UPDATE vaccine_records SET sms_sent=?, call_made=?, email_sent=? WHERE id=?",
            (1 if sms_ok else 0, 1 if call_ok else 0, 1 if email_ok else 0, row['id'])
        )

    conn.commit()
    conn.close()

# ─── AUTH ROUTES ───────────────────────────────────────────────────────────────
@app.route("/api/parent/register", methods=["POST"])
def parent_register():
    data = request.json
    if not all(k in data for k in ["name", "email", "phone", "password"]):
        return jsonify({"error": "Missing fields"}), 400

    # Default all True if not provided
    notify_sms   = 1 if data.get("notify_sms",   True) else 0
    notify_email = 1 if data.get("notify_email", True) else 0
    notify_call  = 1 if data.get("notify_call",  False) else 0

    hashed = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt()).decode()
    conn = get_db()
    try:
        conn.execute(
            """INSERT INTO parents (name, email, phone, password, notify_sms, notify_email, notify_call)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (data["name"], data["email"], data["phone"], hashed,
             notify_sms, notify_email, notify_call)
        )
        conn.commit()
        return jsonify({"message": "Registration successful"}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Email already registered"}), 409
    finally:
        conn.close()

@app.route("/api/parent/login", methods=["POST"])
def parent_login():
    data = request.json
    conn = get_db()
    row  = conn.execute("SELECT * FROM parents WHERE email=?", (data.get("email",""),)).fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Invalid credentials"}), 401
    if row["is_deleted"]:
        return jsonify({"error": "This account has been deleted and cannot be accessed."}), 403
    if bcrypt.checkpw(data["password"].encode(), row["password"].encode()):
        session["parent_id"]   = row["id"]
        session["parent_name"] = row["name"]
        return jsonify({"message": "Login successful", "name": row["name"], "id": row["id"]})
    return jsonify({"error": "Invalid credentials"}), 401

@app.route("/api/parent/logout", methods=["POST"])
def parent_logout():
    session.clear()
    return jsonify({"message": "Logged out"})

@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    data = request.json
    conn = get_db()
    row  = conn.execute("SELECT * FROM admins WHERE username=?", (data.get("username",""),)).fetchone()
    conn.close()
    if row and bcrypt.checkpw(data["password"].encode(), row["password"].encode()):
        session["admin_id"]       = row["id"]
        session["admin_username"] = row["username"]
        return jsonify({"message": "Admin login successful", "username": row["username"]})
    return jsonify({"error": "Invalid credentials"}), 401

@app.route("/api/admin/logout", methods=["POST"])
def admin_logout():
    session.clear()
    return jsonify({"message": "Logged out"})

@app.route("/api/auth/status", methods=["GET"])
def auth_status():
    if "parent_id" in session:
        return jsonify({"role": "parent", "id": session["parent_id"], "name": session.get("parent_name")})
    if "admin_id" in session:
        return jsonify({"role": "admin", "id": session["admin_id"], "username": session.get("admin_username")})
    return jsonify({"role": None})

# ─── PARENT ROUTES ─────────────────────────────────────────────────────────────
@app.route("/api/parent/dashboard", methods=["GET"])
@login_required
def parent_dashboard():
    pid  = session["parent_id"]
    conn = get_db()
    parent = conn.execute(
        "SELECT id, name, email, phone, notify_sms, notify_email, notify_call FROM parents WHERE id=?", (pid,)
    ).fetchone()
    children = conn.execute(
        "SELECT * FROM children WHERE parent_id=? AND is_deprecated=0", (pid,)
    ).fetchall()

    today = date.today().isoformat()
    result = []
    for ch in children:
        records = conn.execute(
            "SELECT * FROM vaccine_records WHERE child_id=? AND is_deprecated=0", (ch["id"],)
        ).fetchall()
        result.append({
            "id": ch["id"], "name": ch["name"], "dob": ch["dob"], "gender": ch["gender"],
            "stats": {
                "upcoming":  sum(1 for r in records if not r["completed"] and r["due_date"] > today),
                "overdue":   sum(1 for r in records if not r["completed"] and r["due_date"] < today),
                "due_today": sum(1 for r in records if not r["completed"] and r["due_date"] == today),
                "completed": sum(1 for r in records if r["completed"]),
            }
        })

    notifications = conn.execute(
        "SELECT * FROM notifications WHERE parent_id=? AND is_read=0 ORDER BY created_at DESC", (pid,)
    ).fetchall()
    conn.close()

    return jsonify({
        "parent": dict(parent),
        "children": result,
        "notifications": [dict(n) for n in notifications]
    })

@app.route("/api/parent/notifications/read", methods=["POST"])
@login_required
def mark_notifications_read():
    conn = get_db()
    conn.execute("UPDATE notifications SET is_read=1 WHERE parent_id=?", (session["parent_id"],))
    conn.commit()
    conn.close()
    return jsonify({"message": "Notifications marked as read"})

# ─── UPDATE REMINDER PREFERENCES ──────────────────────────────────────────────
@app.route("/api/parent/preferences", methods=["PUT"])
@login_required
def update_preferences():
    data = request.json
    pid  = session["parent_id"]
    notify_sms   = 1 if data.get("notify_sms",   False) else 0
    notify_email = 1 if data.get("notify_email", False) else 0
    notify_call  = 1 if data.get("notify_call",  False) else 0

    # Must select at least one
    if not any([notify_sms, notify_email, notify_call]):
        return jsonify({"error": "Please select at least one reminder method."}), 400

    conn = get_db()
    conn.execute(
        "UPDATE parents SET notify_sms=?, notify_email=?, notify_call=? WHERE id=?",
        (notify_sms, notify_email, notify_call, pid)
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Reminder preferences updated successfully"})

@app.route("/api/child/add", methods=["POST"])
@login_required
def add_child():
    data = request.json
    if not all(k in data for k in ["name", "dob"]):
        return jsonify({"error": "Missing fields"}), 400
    pid  = session["parent_id"]
    dob  = datetime.strptime(data["dob"], "%Y-%m-%d").date()
    conn = get_db()
    cur  = conn.execute(
        "INSERT INTO children (parent_id, name, dob, gender) VALUES (?, ?, ?, ?)",
        (pid, data["name"], dob.isoformat(), data.get("gender", ""))
    )
    child_id = cur.lastrowid
    for v in WHO_VACCINES:
        due = dob + timedelta(weeks=v["weeks"])
        conn.execute(
            "INSERT INTO vaccine_records (child_id, vaccine_name, due_date) VALUES (?, ?, ?)",
            (child_id, v["name"], due.isoformat())
        )
    conn.commit()
    conn.close()
    return jsonify({"message": "Child added with vaccine schedule", "child_id": child_id}), 201

@app.route("/api/child/<int:child_id>/vaccines", methods=["GET"])
@login_required
def get_vaccines(child_id):
    pid  = session["parent_id"]
    conn = get_db()
    child = conn.execute(
        "SELECT * FROM children WHERE id=? AND parent_id=? AND is_deprecated=0", (child_id, pid)
    ).fetchone()
    if not child:
        conn.close()
        return jsonify({"error": "Child not found"}), 404
    records = conn.execute(
        "SELECT * FROM vaccine_records WHERE child_id=? AND is_deprecated=0 ORDER BY due_date", (child_id,)
    ).fetchall()
    conn.close()
    today = date.today().isoformat()
    vaccines = []
    for r in records:
        if r["completed"]:            status = "completed"
        elif r["due_date"] == today:  status = "due_today"
        elif r["due_date"] < today:   status = "overdue"
        else:                         status = "upcoming"
        vaccines.append({
            "id": r["id"], "vaccine_name": r["vaccine_name"],
            "due_date": r["due_date"], "completed": bool(r["completed"]),
            "completed_at": r["completed_at"], "status": status,
            "email_sent": bool(r["email_sent"])
        })
    return jsonify({"child": dict(child), "vaccines": vaccines})

@app.route("/api/vaccine/<int:record_id>/complete", methods=["POST"])
@login_required
def mark_complete(record_id):
    pid  = session["parent_id"]
    conn = get_db()
    row  = conn.execute("""
        SELECT vr.* FROM vaccine_records vr
        JOIN children ch ON vr.child_id = ch.id
        WHERE vr.id=? AND ch.parent_id=? AND vr.is_deprecated=0
    """, (record_id, pid)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Record not found"}), 404
    conn.execute(
        "UPDATE vaccine_records SET completed=1, completed_at=? WHERE id=?",
        (datetime.now().isoformat(), record_id)
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Vaccine marked as completed"})

@app.route("/api/parent/delete-account", methods=["DELETE"])
@login_required
def delete_parent_account():
    pid  = session["parent_id"]
    conn = get_db()
    conn.execute("UPDATE parents SET is_deleted=1, deleted_at=? WHERE id=?", (datetime.now().isoformat(), pid))
    conn.execute("UPDATE children SET is_deprecated=1 WHERE parent_id=?", (pid,))
    conn.execute("""
        UPDATE vaccine_records SET is_deprecated=1
        WHERE child_id IN (SELECT id FROM children WHERE parent_id=?)
    """, (pid,))
    conn.commit()
    conn.close()
    session.clear()
    return jsonify({"message": "Account deleted successfully"}), 200

# ─── DELETE SINGLE CHILD ──────────────────────────────────────────────────────
@app.route("/api/child/<int:child_id>/remove", methods=["DELETE"])
@login_required
def delete_child(child_id):
    pid  = session["parent_id"]
    conn = get_db()
    # Verify the child belongs to this parent
    child = conn.execute(
        "SELECT * FROM children WHERE id=? AND parent_id=? AND is_deprecated=0", (child_id, pid)
    ).fetchone()
    if not child:
        conn.close()
        return jsonify({"error": "Child not found"}), 404

    # Deprecate child and all their vaccine records
    conn.execute("UPDATE children SET is_deprecated=1 WHERE id=?", (child_id,))
    conn.execute("UPDATE vaccine_records SET is_deprecated=1 WHERE child_id=?", (child_id,))
    conn.commit()
    conn.close()
    print(f"[DELETE CHILD] Parent {pid} deleted child {child_id} ({child['name']})")
    return jsonify({"message": f"{child['name']} has been removed successfully"}), 200

# ─── HARD DELETE: Sign Out & Erase All Data ────────────────────────────────────
# Permanently removes ALL rows from the database — no recovery possible.
@app.route("/api/parent/erase-all-data", methods=["DELETE"])
@login_required
def erase_all_data():
    pid  = session["parent_id"]
    conn = get_db()
    try:
        # 1. Get all child IDs for this parent
        child_rows = conn.execute(
            "SELECT id FROM children WHERE parent_id=?", (pid,)
        ).fetchall()
        child_ids = [r["id"] for r in child_rows]

        # 2. Hard delete vaccine_records for all children
        if child_ids:
            placeholders = ",".join("?" * len(child_ids))
            conn.execute(
                f"DELETE FROM vaccine_records WHERE child_id IN ({placeholders})",
                child_ids
            )

        # 3. Hard delete notifications
        conn.execute("DELETE FROM notifications WHERE parent_id=?", (pid,))

        # 4. Hard delete children
        conn.execute("DELETE FROM children WHERE parent_id=?", (pid,))

        # 5. Hard delete the parent row itself
        conn.execute("DELETE FROM parents WHERE id=?", (pid,))

        conn.commit()
        print(f"[ERASE] Parent {pid} fully erased from database.")
    except Exception as e:
        conn.rollback()
        conn.close()
        print(f"[ERASE ERROR] {e}")
        return jsonify({"error": "Failed to erase data. Please try again."}), 500

    conn.close()
    session.clear()
    return jsonify({"message": "All data permanently erased."}), 200

# ─── ADMIN ROUTES ──────────────────────────────────────────────────────────────
@app.route("/api/admin/delete-vaccine/<int:record_id>", methods=["DELETE"])
@admin_required
def admin_delete_vaccine(record_id):
    conn = get_db()
    row  = conn.execute("""
        SELECT vr.id, vr.vaccine_name, vr.completed, ch.name as child_name, ch.parent_id
        FROM vaccine_records vr JOIN children ch ON vr.child_id = ch.id
        WHERE vr.id=? AND vr.is_deprecated=0
    """, (record_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Vaccine record not found"}), 404
    conn.execute("UPDATE vaccine_records SET is_deprecated=1 WHERE id=?", (record_id,))
    if not row["completed"]:
        conn.execute(
            "INSERT INTO notifications (parent_id, message) VALUES (?, ?)",
            (row["parent_id"],
             f"⚠️ Admin removed your vaccine record: {row['vaccine_name']} for {row['child_name']}. Contact your health center for questions.")
        )
    conn.commit()
    conn.close()
    return jsonify({"message": "Vaccine record deleted successfully"}), 200

@app.route("/api/admin/dashboard", methods=["GET"])
@admin_required
def admin_dashboard():
    conn  = get_db()
    today = date.today().isoformat()

    records = conn.execute("""
        SELECT vr.id, vr.vaccine_name, vr.due_date, vr.completed,
               vr.sms_sent, vr.call_made, vr.email_sent,
               ch.name as child_name,
               p.id as parent_id, p.name as parent_name,
               p.phone, p.email as parent_email,
               p.is_deleted as parent_is_deleted,
               p.notify_sms, p.notify_email, p.notify_call
        FROM vaccine_records vr
        JOIN children ch ON vr.child_id = ch.id
        JOIN parents p ON ch.parent_id = p.id
        WHERE vr.is_deprecated = 0
        ORDER BY p.is_deleted ASC, vr.due_date DESC
        LIMIT 100
    """).fetchall()

    stats = {
        "total_children": conn.execute("SELECT COUNT(*) FROM children WHERE is_deprecated=0").fetchone()[0],
        "total_parents":  conn.execute("SELECT COUNT(*) FROM parents WHERE is_deleted=0").fetchone()[0],
        "total_vaccines": conn.execute("SELECT COUNT(*) FROM vaccine_records WHERE is_deprecated=0").fetchone()[0],
        "completed":      conn.execute("SELECT COUNT(*) FROM vaccine_records WHERE completed=1 AND is_deprecated=0").fetchone()[0],
        "overdue":        conn.execute("SELECT COUNT(*) FROM vaccine_records WHERE completed=0 AND is_deprecated=0 AND due_date<?", (today,)).fetchone()[0],
        "due_today":      conn.execute("SELECT COUNT(*) FROM vaccine_records WHERE completed=0 AND is_deprecated=0 AND due_date=?", (today,)).fetchone()[0],
    }
    conn.close()
    return jsonify({"stats": stats, "records": [dict(r) for r in records]})

@app.route("/api/admin/send_sms/<int:record_id>", methods=["POST"])
@admin_required
def admin_send_sms(record_id):
    conn = get_db()
    row  = conn.execute("""
        SELECT vr.vaccine_name, vr.due_date, ch.name as child_name, p.phone, p.is_deleted
        FROM vaccine_records vr JOIN children ch ON vr.child_id = ch.id
        JOIN parents p ON ch.parent_id = p.id WHERE vr.id=? AND vr.is_deprecated=0
    """, (record_id,)).fetchone()
    if not row: conn.close(); return jsonify({"error": "Record not found"}), 404
    if row["is_deleted"]: conn.close(); return jsonify({"error": "Cannot SMS deleted account"}), 403
    ok = send_sms(row["phone"],
        f"💉 REMINDER: {row['child_name']}'s {row['vaccine_name']} vaccine is due on {row['due_date']}. "
        f"Please visit your health center. - ImmunizeTrack"
    )
    if ok:
        conn.execute("UPDATE vaccine_records SET sms_sent=1 WHERE id=?", (record_id,))
        conn.commit()
    conn.close()
    if ok:
        return jsonify({"message": "SMS sent successfully"}), 200
    return jsonify({"error": "SMS failed — check Twilio credentials"}), 500

@app.route("/api/admin/make_call/<int:record_id>", methods=["POST"])
@admin_required
def admin_make_call(record_id):
    conn = get_db()
    row  = conn.execute("""
        SELECT vr.vaccine_name, vr.due_date, ch.name as child_name, p.phone, p.is_deleted
        FROM vaccine_records vr JOIN children ch ON vr.child_id = ch.id
        JOIN parents p ON ch.parent_id = p.id WHERE vr.id=? AND vr.is_deprecated=0
    """, (record_id,)).fetchone()
    if not row: conn.close(); return jsonify({"error": "Record not found"}), 404
    if row["is_deleted"]: conn.close(); return jsonify({"error": "Cannot call deleted account"}), 403
    ok = make_call(row["phone"], row["child_name"], row["vaccine_name"], row["due_date"], record_id=record_id)
    if ok:
        conn.execute("UPDATE vaccine_records SET call_made=1 WHERE id=?", (record_id,))
        conn.commit()
    conn.close()
    if ok:
        return jsonify({"message": "Call initiated successfully"}), 200
    return jsonify({"error": "Call failed — check Twilio credentials"}), 500

@app.route("/api/admin/send_email/<int:record_id>", methods=["POST"])
@admin_required
def admin_send_email(record_id):
    conn = get_db()
    row  = conn.execute("""
        SELECT vr.vaccine_name, vr.due_date, vr.completed, ch.name as child_name,
               p.name as parent_name, p.email as parent_email, p.is_deleted
        FROM vaccine_records vr JOIN children ch ON vr.child_id = ch.id
        JOIN parents p ON ch.parent_id = p.id WHERE vr.id=? AND vr.is_deprecated=0
    """, (record_id,)).fetchone()
    if not row: conn.close(); return jsonify({"error": "Record not found"}), 404
    if row["is_deleted"]: conn.close(); return jsonify({"error": "Cannot email deleted account"}), 403
    today      = date.today().isoformat()
    is_overdue = (not row["completed"]) and (row["due_date"] < today)
    ok = send_email(
        to_email=row["parent_email"], to_name=row["parent_name"],
        child_name=row["child_name"], vaccine_name=row["vaccine_name"],
        due_date=row["due_date"], is_overdue=is_overdue
    )
    if ok:
        conn.execute("UPDATE vaccine_records SET email_sent=1 WHERE id=?", (record_id,))
        conn.commit()
    conn.close()
    if ok:
        return jsonify({"message": f"Email sent to {row['parent_email']} successfully"}), 200
    return jsonify({"error": "Email failed — check Gmail credentials in .env"}), 500

# ─── Main ──────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    init_db()
    scheduler = BackgroundScheduler()
    scheduler.add_job(send_reminders, "cron", hour=9, minute=0)
    scheduler.start()
    print("✅ Scheduler started — reminders run daily at 9:00 AM")
    app.run(debug=True, port=5000, use_reloader=False)
