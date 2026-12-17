import os
import json
import hmac
import time
import base64
import hashlib
import secrets
from datetime import datetime
from pathlib import Path
from typing import Optional, List

import joblib
import pandas as pd
import pymysql
from pymysql.cursors import DictCursor
from fastapi import FastAPI, Depends, HTTPException, Header, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# ------------------------------------------------------------
# Konfigurasi Database MySQL (Default cocok untuk XAMPP)
# Bisa di-override via environment variable.
# ------------------------------------------------------------
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "127.0.0.1"),
    "port": int(os.getenv("DB_PORT", "3306")),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "dia_youth_db"),
    "charset": "utf8mb4",
    "cursorclass": DictCursor,
    "autocommit": True,
}

SECRET_KEY = os.getenv("JWT_SECRET", "dia-youth-secret-change-in-production-2026")
TOKEN_EXPIRE_SECONDS = 60 * 60 * 24 * 7  # 7 hari

MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

def format_date_id(dt) -> str:
    if isinstance(dt, str):
        return dt
    if not dt:
        dt = datetime.now()
    return f"{dt.day:02d} {MONTHS_ID[dt.month - 1]} {dt.year}"

def get_db():
    return pymysql.connect(**DB_CONFIG)

# ------------------------------------------------------------
# Password Hashing (PBKDF2-SHA256 stdlib) & Token (HS256 JWT)
# ------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256$100000${salt}${base64.b64encode(dk).decode('ascii')}"

def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, iters, salt, hash_b64 = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iters))
        computed = base64.b64encode(dk).decode("ascii")
        return hmac.compare_digest(computed, hash_b64)
    except Exception:
        return False

def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))

def create_access_token(user_id: int, email: str) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(json.dumps({
        "sub": user_id,
        "email": email,
        "exp": int(time.time()) + TOKEN_EXPIRE_SECONDS
    }).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = _b64url_encode(hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"

def decode_access_token(token: str) -> Optional[dict]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = _b64url_encode(hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest())
        if not hmac.compare_digest(sig_b64, expected_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None

def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload:
        return None
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, email, default_age, default_gender, default_weight_kg, default_height_cm, created_at FROM users WHERE id = %s",
                (payload["sub"],)
            )
            user = cur.fetchone()
        conn.close()
        return user
    except Exception:
        return None

def require_user(user: Optional[dict] = Depends(get_optional_user)) -> dict:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Silakan login terlebih dahulu untuk mengakses fitur ini."
        )
    return user

def serialize_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "default_age": int(user["default_age"]),
        "default_gender": user["default_gender"],
        "default_weight_kg": float(user["default_weight_kg"]),
        "default_height_cm": float(user["default_height_cm"]),
    }

def serialize_screening(row: dict) -> dict:
    return {
        "id": row["id"],
        "date": format_date_id(row.get("screened_at")),
        "age": int(row["age"]),
        "gender": row["gender"],
        "weight": float(row["weight_kg"]),
        "height": float(row["height_cm"]),
        "bmi": float(row["bmi"]),
        "bmiCategory": row["bmi_category"],
        "hba1c": float(row["hba1c_level"]),
        "glucose": float(row["blood_glucose_level"]),
        "hypertension": int(row["hypertension"]),
        "heartDisease": int(row["heart_disease"]),
        "smoking": "no_info" if row["smoking_history"] == "No Info" else row["smoking_history"],
        "prob": float(row["probability"]),
        "tier": row["tier"],
        "label": row["label"],
        "source": row["model_source"],
    }

def classify_tier(prob: float):
    if prob < 30:
        return "low", "Risiko Rendah"
    if prob < 70:
        return "moderate", "Risiko Sedang"
    return "high", "Risiko Tinggi"

def bmi_category(bmi: float) -> str:
    if bmi < 18.5:
        return "Kurus"
    if bmi < 25:
        return "Normal"
    if bmi < 30:
        return "Berlebih"
    return "Obesitas"

def normalize_smoking(val: str) -> str:
    if val in ("no_info", "No Info"):
        return "No Info"
    if val in ("never", "former", "current"):
        return val
    return "never"

# ------------------------------------------------------------
# FastAPI App & Model Loading
# ------------------------------------------------------------
app = FastAPI(title="DIA-YOUTH API (Guest & User + MySQL)", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_PATH = Path(__file__).parent / "dia_youth_model_v1.joblib"
model_pipe = joblib.load(MODEL_PATH)

# ------------------------------------------------------------
# Request Schemas
# ------------------------------------------------------------
class RegisterInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=150)
    password: str = Field(min_length=6, max_length=128)
    default_age: int = 22
    default_gender: str = "Female"
    default_weight_kg: float = 62.0
    default_height_cm: float = 167.0

class LoginInput(BaseModel):
    email: str
    password: str

class ProfileUpdateInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    default_age: int = 22
    default_gender: str = "Female"
    default_weight_kg: float = 62.0
    default_height_cm: float = 167.0

class PredictionInput(BaseModel):
    gender: str = "Female"
    age: float = 22
    hypertension: int = 0
    heart_disease: int = 0
    smoking_history: str = "never"
    bmi: float = 22.2
    HbA1c_level: float = 5.3
    blood_glucose_level: float = 108
    weight_kg: Optional[float] = 62.0
    height_cm: Optional[float] = 167.0

class ScreeningMigrateItem(BaseModel):
    age: int = 22
    gender: str = "Female"
    weight: float = 62.0
    height: float = 167.0
    bmi: float = 22.2
    bmiCategory: Optional[str] = "Normal"
    hba1c: float = 5.3
    glucose: float = 108.0
    hypertension: int = 0
    heartDisease: int = 0
    smoking: str = "never"
    prob: float = 25.0
    tier: Optional[str] = None
    label: Optional[str] = None
    source: Optional[str] = "local_fallback"

# ------------------------------------------------------------
# Endpoints: Health
# ------------------------------------------------------------
@app.get("/api/health")
def health():
    db_ok = False
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
        conn.close()
        db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok",
        "model": MODEL_PATH.name,
        "database_connected": db_ok
    }

# ------------------------------------------------------------
# Endpoints: Auth (User Register, Login, Profile)
# ------------------------------------------------------------
@app.post("/api/auth/register", status_code=201)
def register(data: RegisterInput):
    email = data.email.strip().lower()
    gender = "Male" if data.default_gender == "Male" else "Female"
    pw_hash = hash_password(data.password)

    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE email = %s", (email,))
            if cur.fetchone():
                conn.close()
                raise HTTPException(status_code=400, detail="Email sudah terdaftar. Silakan login.")

            cur.execute(
                """
                INSERT INTO users (name, email, password_hash, default_age, default_gender, default_weight_kg, default_height_cm)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (data.name.strip(), email, pw_hash, data.default_age, gender, data.default_weight_kg, data.default_height_cm)
            )
            user_id = cur.lastrowid
            cur.execute(
                "SELECT id, name, email, default_age, default_gender, default_weight_kg, default_height_cm FROM users WHERE id = %s",
                (user_id,)
            )
            user = cur.fetchone()
        conn.close()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal terhubung ke MySQL: {e}")

    token = create_access_token(user["id"], user["email"])
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}

@app.post("/api/auth/login")
def login(data: LoginInput):
    email = data.email.strip().lower()
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, email, password_hash, default_age, default_gender, default_weight_kg, default_height_cm FROM users WHERE email = %s",
                (email,)
            )
            user = cur.fetchone()
        conn.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal terhubung ke MySQL: {e}")

    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email atau password salah.")

    token = create_access_token(user["id"], user["email"])
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}

@app.get("/api/auth/me")
def get_me(user: dict = Depends(require_user)):
    return {"user": serialize_user(user)}

@app.put("/api/auth/profile")
def update_profile(data: ProfileUpdateInput, user: dict = Depends(require_user)):
    gender = "Male" if data.default_gender == "Male" else "Female"
    conn = get_db()
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE users
            SET name = %s, default_age = %s, default_gender = %s, default_weight_kg = %s, default_height_cm = %s
            WHERE id = %s
            """,
            (data.name.strip(), data.default_age, gender, data.default_weight_kg, data.default_height_cm, user["id"])
        )
        cur.execute(
            "SELECT id, name, email, default_age, default_gender, default_weight_kg, default_height_cm FROM users WHERE id = %s",
            (user["id"],)
        )
        updated = cur.fetchone()
    conn.close()
    return {"user": serialize_user(updated)}

# ------------------------------------------------------------
# Endpoints: Predict (Guest & User)
# ------------------------------------------------------------
@app.post("/api/predict")
def predict(data: PredictionInput, user: Optional[dict] = Depends(get_optional_user)):
    smoking_norm = normalize_smoking(data.smoking_history)
    gender_norm = "Male" if data.gender == "Male" else "Female"

    row = pd.DataFrame([{
        "gender": gender_norm,
        "age": data.age,
        "hypertension": data.hypertension,
        "heart_disease": data.heart_disease,
        "smoking_history": smoking_norm,
        "bmi": data.bmi,
        "HbA1c_level": data.HbA1c_level,
        "blood_glucose_level": data.blood_glucose_level,
    }])

    prob = round(float(model_pipe.predict_proba(row)[0, 1]) * 100.0, 1)
    pred = int(model_pipe.predict(row)[0])
    tier, label = classify_tier(prob)
    saved_to_db = False
    screening_id = None

    # Simpan permanen ke MySQL hanya jika sudah login sebagai User
    if user:
        try:
            conn = get_db()
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO screenings
                    (user_id, age, gender, weight_kg, height_cm, bmi, bmi_category, hba1c_level, blood_glucose_level, hypertension, heart_disease, smoking_history, probability, tier, label, model_source)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        user["id"], int(data.age), gender_norm,
                        float(data.weight_kg or 62.0), float(data.height_cm or 167.0),
                        float(data.bmi), bmi_category(float(data.bmi)),
                        float(data.HbA1c_level), float(data.blood_glucose_level),
                        int(data.hypertension), int(data.heart_disease), smoking_norm,
                        prob, tier, label, "backend_model"
                    )
                )
                screening_id = cur.lastrowid
            conn.close()
            saved_to_db = True
        except Exception:
            saved_to_db = False

    return {
        "probability": prob,
        "prediction": pred,
        "tier": tier,
        "label": label,
        "source": "backend_model",
        "saved_to_db": saved_to_db,
        "screening_id": screening_id
    }

# ------------------------------------------------------------
# Endpoints: Screenings History (User Only)
# ------------------------------------------------------------
@app.get("/api/screenings")
def list_screenings(user: dict = Depends(require_user)):
    conn = get_db()
    with conn.cursor() as cur:
        cur.execute(
            "SELECT * FROM screenings WHERE user_id = %s ORDER BY screened_at DESC, id DESC LIMIT 50",
            (user["id"],)
        )
        rows = cur.fetchall()
    conn.close()
    return {"screenings": [serialize_screening(r) for r in rows]}

@app.post("/api/screenings/migrate")
def migrate_guest_screenings(items: List[ScreeningMigrateItem], user: dict = Depends(require_user)):
    if not items:
        return {"migrated": 0}
    conn = get_db()
    count = 0
    with conn.cursor() as cur:
        for item in items[:20]:
            gender_norm = "Male" if item.gender == "Male" else "Female"
            smoking_norm = normalize_smoking(item.smoking)
            tier, label = classify_tier(item.prob)
            cur.execute(
                """
                INSERT INTO screenings
                (user_id, age, gender, weight_kg, height_cm, bmi, bmi_category, hba1c_level, blood_glucose_level, hypertension, heart_disease, smoking_history, probability, tier, label, model_source)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    user["id"], int(item.age), gender_norm,
                    float(item.weight), float(item.height),
                    float(item.bmi), item.bmiCategory or bmi_category(item.bmi),
                    float(item.hba1c), float(item.glucose),
                    int(item.hypertension), int(item.heartDisease), smoking_norm,
                    round(float(item.prob), 1), tier, label, item.source or "migrated_guest"
                )
            )
            count += 1
    conn.close()
    return {"migrated": count}

@app.delete("/api/screenings/{screening_id}")
def delete_screening(screening_id: int, user: dict = Depends(require_user)):
    conn = get_db()
    with conn.cursor() as cur:
        cur.execute("DELETE FROM screenings WHERE id = %s AND user_id = %s", (screening_id, user["id"]))
        deleted = cur.rowcount
    conn.close()
    if not deleted:
        raise HTTPException(status_code=404, detail="Riwayat tidak ditemukan.")
    return {"deleted": True}

@app.delete("/api/screenings")
def clear_screenings(user: dict = Depends(require_user)):
    conn = get_db()
    with conn.cursor() as cur:
        cur.execute("DELETE FROM screenings WHERE user_id = %s", (user["id"],))
        deleted = cur.rowcount
    conn.close()
    return {"deleted_count": deleted}

# Mount static frontend at root (run uvicorn from dia-youth-webapp/backend/)
STATIC_DIR = Path(__file__).parent.parent
app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
