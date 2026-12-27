"""
Email & Message (SMS / Chat) Phishing Detection Engine.
Loads trained TF-IDF + CalibratedLinearSVC pipelines from ml/models/,
extracts embedded URLs for cross-checking with the XGBoost URL detector,
and evaluates security red-flag heuristics.
"""

import os
import re
import time
from typing import Any, Dict, List, Optional
import joblib

_REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
_MODELS_DIR = os.path.join(_REPO_ROOT, "ml", "models")

URL_REGEX = re.compile(r"(https?://[^\s<>\"'\)\]]+|www\.[^\s<>\"'\)\]]+)", re.IGNORECASE)

URGENCY_PATTERNS = [
    r"\burgent\b", r"\bimmediately\b", r"\bsuspend(ed)?\b", r"\b24\s*hours?\b",
    r"\bexpire[sd]?\b", r"\bblocked?\b", r"\bunauthorized\b", r"\baction required\b",
    r"\bdisconnect(ed)?\b", r"\bverify now\b", r"\baccount.*limit(ed)?\b",
]

CREDENTIAL_PATTERNS = [
    r"\botp\b", r"\bkyc\b", r"\bpassword\b", r"\bpin\b", r"\bcvv\b",
    r"\bbank\s*account\b", r"\bcredit\s*card\b", r"\bconfirm your\b",
    r"\bupdate.*details\b", r"\blogin\b", r"\breset.*account\b",
]

PRIZE_PATTERNS = [
    r"\bcongratulations\b", r"\bwon\b", r"\bclaim\b", r"\bcashback\b",
    r"\blottery\b", r"\bfree\s*gift\b", r"\bexclusive.*offer\b", r"\b90%\s*off\b",
]


def _extract_urls(text: str) -> List[str]:
    found = URL_REGEX.findall(text or "")
    cleaned = []
    seen = set()
    for u in found:
        u = u.rstrip(".,;:!?)")
        if u.lower().startswith("www."):
            u = "http://" + u
        if u not in seen:
            seen.add(u)
            cleaned.append(u)
    return cleaned[:5]


def _detect_red_flags(text: str, sender: str = "") -> List[str]:
    flags: List[str] = []
    lower = (text or "").lower()

    if any(re.search(p, lower) for p in URGENCY_PATTERNS):
        flags.append("Urgency or account-suspension pressure language detected")
    if any(re.search(p, lower) for p in CREDENTIAL_PATTERNS):
        flags.append("Requests sensitive credentials, OTP, KYC, or financial details")
    if any(re.search(p, lower) for p in PRIZE_PATTERNS):
        flags.append("Suspicious prize, lottery, or unrealistic promotional claim")

    if sender:
        sender_lower = sender.lower()
        free_domains = ("@gmail.com", "@yahoo.com", "@hotmail.com", "@outlook.com")
        brand_keywords = ("bank", "paypal", "amazon", "sbi", "hdfc", "icici", "microsoft", "apple", "support")
        if any(fd in sender_lower for fd in free_domains) and any(bk in lower for bk in brand_keywords):
            flags.append("Sender uses a free webmail address while referencing a bank or brand")

    return flags


class TextThreatDetector:
    """Unified detector for Malicious Emails and Malicious Messages (SMS/Chat)."""

    def __init__(self, models_dir: Optional[str] = None):
        models_dir = models_dir or _MODELS_DIR
        email_path = os.path.join(models_dir, "email_phishing_model.pkl")
        sms_path = os.path.join(models_dir, "sms_phishing_model.pkl")

        self.email_model = joblib.load(email_path) if os.path.exists(email_path) else None
        self.sms_model = joblib.load(sms_path) if os.path.exists(sms_path) else None

    def _scan_embedded_urls(self, urls: List[str], url_detector: Any) -> List[Dict[str, Any]]:
        results = []
        if not url_detector or not urls:
            return results
        for u in urls[:3]:
            try:
                res = url_detector.predict_url(u)
                results.append({
                    "url": u,
                    "prediction": res.get("prediction", "Unknown"),
                    "phishing_probability": round(float(res.get("phishing_probability", 0.0)), 4),
                    "risk_level": res.get("risk_level", "UNKNOWN"),
                })
            except Exception as exc:
                results.append({
                    "url": u,
                    "prediction": "Error",
                    "phishing_probability": 0.5,
                    "risk_level": "UNKNOWN",
                    "error": str(exc),
                })
        return results

    def _build_assessment(
        self,
        channel: str,
        ml_prob: float,
        red_flags: List[str],
        url_results: List[Dict[str, Any]],
        elapsed_ms: float,
    ) -> Dict[str, Any]:
        any_phishing_url = any(
            u.get("prediction", "").lower() == "phishing" or u.get("phishing_probability", 0) >= 0.65
            for u in url_results
        )
        if any_phishing_url:
            red_flags.append("Contains an embedded URL flagged as Phishing by the XGBoost URL engine")

        # Calibrated combined risk probability
        effective_prob = ml_prob
        if any_phishing_url:
            effective_prob = max(effective_prob, 0.90)
        elif len(red_flags) >= 2:
            effective_prob = max(effective_prob, 0.78)

        is_malicious = effective_prob >= 0.50
        prediction = "Phishing" if is_malicious else "Legitimate"
        confidence = effective_prob if is_malicious else (1.0 - effective_prob)

        trust_score = max(0, min(100, int(round((1.0 - effective_prob) * 100))))
        if trust_score >= 80:
            risk_level, verdict, badge_color = "LOW", "TRUSTED", "green"
        elif trust_score >= 55:
            risk_level, verdict, badge_color = "MEDIUM", "SUSPICIOUS", "amber"
        elif trust_score >= 30:
            risk_level, verdict, badge_color = "HIGH", "DANGEROUS", "red"
        else:
            risk_level, verdict, badge_color = "CRITICAL", "CRITICAL THREAT", "red"

        if not red_flags:
            red_flags.append(
                "No urgent credential-harvesting or suspicious link patterns detected."
                if not is_malicious
                else "Text patterns strongly match known phishing/smishing campaigns."
            )

        return {
            "channel": channel,
            "prediction": prediction,
            "label": 1 if is_malicious else 0,
            "confidence": round(float(confidence), 4),
            "phishing_probability": round(float(effective_prob), 4),
            "legitimate_probability": round(float(1.0 - effective_prob), 4),
            "trust_score": trust_score,
            "max_score": 100,
            "verdict": verdict,
            "risk_level": risk_level,
            "badge_color": badge_color,
            "red_flags": red_flags,
            "embedded_urls": url_results,
            "scan_time_ms": round(elapsed_ms, 2),
        }

    def predict_email(
        self,
        body: str,
        subject: str = "",
        sender: str = "",
        url_detector: Any = None,
    ) -> Dict[str, Any]:
        t0 = time.perf_counter()
        if self.email_model is None:
            raise RuntimeError("Email phishing model is not loaded.")

        clean_subj = re.sub(r"\s+", " ", (subject or "").strip())
        clean_body = re.sub(r"\s+", " ", (body or "").strip())
        combined = f"Subject: {clean_subj} {clean_body}".strip() if clean_subj else clean_body

        ml_prob = float(self.email_model.predict_proba([combined])[0][1])
        urls = _extract_urls(f"{clean_subj} {clean_body}")
        url_results = self._scan_embedded_urls(urls, url_detector)
        red_flags = _detect_red_flags(combined, sender=sender)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        return self._build_assessment("email", ml_prob, red_flags, url_results, elapsed_ms)

    def predict_message(self, message: str, url_detector: Any = None) -> Dict[str, Any]:
        t0 = time.perf_counter()
        if self.sms_model is None:
            raise RuntimeError("SMS phishing model is not loaded.")

        clean_msg = re.sub(r"\s+", " ", (message or "").strip())
        ml_prob = float(self.sms_model.predict_proba([clean_msg])[0][1])
        urls = _extract_urls(clean_msg)
        url_results = self._scan_embedded_urls(urls, url_detector)
        red_flags = _detect_red_flags(clean_msg)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        return self._build_assessment("message", ml_prob, red_flags, url_results, elapsed_ms)

