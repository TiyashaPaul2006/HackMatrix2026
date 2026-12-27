"""
Train and evaluate Email Phishing and Message/SMS Phishing (Smishing) models.
Compares LogisticRegression, Calibrated LinearSVC, and ComplementNB using
Word + Character N-gram TF-IDF pipelines on stratified 70/15/15 splits.
"""

import json
import os
import time
import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

BASE_DIR = r"d:\AI-Phishing-Detection\Dataset"
PROCESSED_DIR = os.path.join(BASE_DIR, "processed")
MODELS_DIR = os.path.join(BASE_DIR, "models")
RESULTS_DIR = os.path.join(BASE_DIR, "results")
os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(RESULTS_DIR, exist_ok=True)


def build_vectorizer(word_max: int, char_max: int, word_min_df: int, char_min_df: int) -> FeatureUnion:
    return FeatureUnion([
        (
            "word_tfidf",
            TfidfVectorizer(
                ngram_range=(1, 2),
                max_features=word_max,
                min_df=word_min_df,
                sublinear_tf=True,
                strip_accents="unicode",
            ),
        ),
        (
            "char_tfidf",
            TfidfVectorizer(
                analyzer="char_wb",
                ngram_range=(3, 5),
                max_features=char_max,
                min_df=char_min_df,
                sublinear_tf=True,
            ),
        ),
    ])


def evaluate_model(name: str, pipe: Pipeline, X_test, y_test) -> dict:
    t0 = time.perf_counter()
    preds = pipe.predict(X_test)
    probs = pipe.predict_proba(X_test)[:, 1]
    elapsed = time.perf_counter() - t0
    cm = confusion_matrix(y_test, preds).tolist()
    return {
        "model": name,
        "accuracy": round(float(accuracy_score(y_test, preds)), 6),
        "precision": round(float(precision_score(y_test, preds)), 6),
        "recall": round(float(recall_score(y_test, preds)), 6),
        "f1": round(float(f1_score(y_test, preds)), 6),
        "roc_auc": round(float(roc_auc_score(y_test, probs)), 6),
        "confusion_matrix": cm,
        "eval_seconds": round(elapsed, 3),
    }


def train_and_select(
    task_name: str,
    texts: pd.Series,
    labels: pd.Series,
    model_filename: str,
    word_max: int,
    char_max: int,
    word_min_df: int,
    char_min_df: int,
):
    print(f"\n==================== {task_name.upper()} ====================")
    X_train, X_temp, y_train, y_temp = train_test_split(
        texts, labels, test_size=0.30, random_state=42, stratify=labels
    )
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, random_state=42, stratify=y_temp
    )
    print(f"Split -> Train: {len(X_train):,} | Val: {len(X_val):,} | Test: {len(X_test):,}")

    candidates = {
        "ComplementNB": ComplementNB(alpha=0.5),
        "LogisticRegression": LogisticRegression(
            C=2.0, max_iter=1000, class_weight="balanced", random_state=42
        ),
        "CalibratedLinearSVC": CalibratedClassifierCV(
            LinearSVC(C=1.0, class_weight="balanced", random_state=42),
            cv=3,
            method="sigmoid",
        ),
    }

    best_name = None
    best_pipe = None
    best_val_f1 = -1.0
    val_results = []

    for clf_name, clf in candidates.items():
        t0 = time.perf_counter()
        pipe = Pipeline([
            ("features", build_vectorizer(word_max, char_max, word_min_df, char_min_df)),
            ("clf", clf),
        ])
        pipe.fit(X_train, y_train)
        train_sec = round(time.perf_counter() - t0, 2)
        res = evaluate_model(clf_name, pipe, X_val, y_val)
        res["train_seconds"] = train_sec
        val_results.append(res)
        print(
            f"[Val] {clf_name:20s} | Acc={res['accuracy']:.4f} | P={res['precision']:.4f} "
            f"| R={res['recall']:.4f} | F1={res['f1']:.4f} | AUC={res['roc_auc']:.4f} ({train_sec}s)"
        )
        if res["f1"] > best_val_f1:
            best_val_f1 = res["f1"]
            best_name = clf_name
            best_pipe = pipe

    print(f"\n-> Selected Champion for {task_name}: {best_name}")
    test_res = evaluate_model(best_name, best_pipe, X_test, y_test)
    print(
        f"[Test] {best_name:20s} | Acc={test_res['accuracy']:.4f} | P={test_res['precision']:.4f} "
        f"| R={test_res['recall']:.4f} | F1={test_res['f1']:.4f} | AUC={test_res['roc_auc']:.4f}"
    )
    print("Test Confusion Matrix:", test_res["confusion_matrix"])
    print(classification_report(y_test, best_pipe.predict(X_test), target_names=["Legitimate", "Malicious/Phishing"]))

    out_path = os.path.join(MODELS_DIR, model_filename)
    joblib.dump(best_pipe, out_path, compress=3)
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Saved champion pipeline: {out_path} ({size_mb:.2f} MB)")

    return {
        "task": task_name,
        "dataset_size": int(len(texts)),
        "split_sizes": {"train": len(X_train), "val": len(X_val), "test": len(X_test)},
        "champion": best_name,
        "validation_results": val_results,
        "test_results": test_res,
        "model_path": out_path,
        "model_size_mb": round(size_mb, 2),
    }


if __name__ == "__main__":
    email_df = pd.read_parquet(os.path.join(PROCESSED_DIR, "email_cleaned.parquet"), engine="fastparquet")
    sms_df = pd.read_csv(os.path.join(PROCESSED_DIR, "sms_cleaned.csv"))

    email_summary = train_and_select(
        task_name="Email Phishing Detection",
        texts=email_df["combined_text"],
        labels=email_df["label"],
        model_filename="email_phishing_model.pkl",
        word_max=60000,
        char_max=30000,
        word_min_df=3,
        char_min_df=5,
    )

    sms_summary = train_and_select(
        task_name="Message / SMS Phishing Detection",
        texts=sms_df["text"],
        labels=sms_df["label"],
        model_filename="sms_phishing_model.pkl",
        word_max=25000,
        char_max=20000,
        word_min_df=2,
        char_min_df=3,
    )

    summary_path = os.path.join(RESULTS_DIR, "text_models_evaluation.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump({"email": email_summary, "sms": sms_summary}, f, indent=2)
    print(f"\nSaved full evaluation report: {summary_path}")

