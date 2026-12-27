"""
Clean, normalize, and deduplicate Email and Message/SMS datasets
for Malicious Email and Malicious Message (Smishing) model training.
"""

import os
import re
import pandas as pd

BASE_DIR = r"d:\AI-Phishing-Detection\Dataset"
RAW_DIR = os.path.join(BASE_DIR, "raw_text")
OUT_DIR = os.path.join(BASE_DIR, "processed")
os.makedirs(OUT_DIR, exist_ok=True)


def normalize_text(s: str) -> str:
    if not isinstance(s, str):
        return ""
    s = re.sub(r"\s+", " ", s).strip()
    return s


def prepare_email_dataset():
    print("=== PREPARING EMAIL DATASET ===")
    files = [
        os.path.join(RAW_DIR, "hf_email_seven", "train_0.parquet"),
        os.path.join(RAW_DIR, "hf_email_seven", "test_0.parquet"),
        os.path.join(RAW_DIR, "hf_email_seven", "test_1.parquet"),
    ]
    dfs = [pd.read_parquet(f, engine="fastparquet") for f in files]
    df = pd.concat(dfs, ignore_index=True)
    print(f"Raw Email rows: {len(df):,}")

    df["subject"] = df["subject"].fillna("").astype(str).map(normalize_text)
    df["text"] = df["text"].fillna("").astype(str).map(normalize_text)
    df["sender"] = df["sender"].fillna("").astype(str).map(normalize_text)
    df["label"] = df["label"].astype(int)

    # Combine subject + body for unified text signal, while preserving sender/subject
    df["combined_text"] = (
        df["subject"].apply(lambda s: f"Subject: {s} " if s else "")
        + df["text"]
    ).str.strip()

    # Drop empty content
    before_empty = len(df)
    df = df[df["combined_text"].str.len() >= 10].copy()
    print(f"Dropped empty/too-short (<10 chars): {before_empty - len(df):,}")

    # Deduplicate on lowercased normalized combined_text
    df["_norm_key"] = df["combined_text"].str.lower()
    # Check conflicting labels on same text
    conflicts = df.groupby("_norm_key")["label"].nunique()
    conflict_keys = set(conflicts[conflicts > 1].index)
    if conflict_keys:
        print(f"Dropping conflicting-label duplicate texts: {len(conflict_keys):,}")
        df = df[~df["_norm_key"].isin(conflict_keys)].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["_norm_key"]).drop(columns=["_norm_key"]).reset_index(drop=True)
    print(f"Removed exact/normalized duplicates: {before_dedup - len(df):,}")
    print(f"Final Cleaned Email rows: {len(df):,}")
    print("Label distribution:", df["label"].value_counts().to_dict())

    out_path = os.path.join(OUT_DIR, "email_cleaned.parquet")
    df[["sender", "subject", "text", "combined_text", "label", "dataset_name"]].to_parquet(
        out_path, engine="fastparquet", index=False
    )
    print(f"Saved: {out_path}\n")
    return df


def prepare_sms_dataset():
    print("=== PREPARING MESSAGE / SMS DATASET ===")
    # 1. UCI SMS Spam
    uci = pd.read_csv(
        os.path.join(RAW_DIR, "uci_sms", "SMSSpamCollection"),
        sep="\t",
        header=None,
        names=["raw_label", "text"],
    )
    uci["label"] = uci["raw_label"].map({"ham": 0, "spam": 1}).astype(int)
    uci["source"] = "uci_sms"

    # 2. CloveAI India Spam/Smishing SMS
    sms_in = pd.read_parquet(
        os.path.join(RAW_DIR, "hf_sms_india", "default_train_0.parquet"),
        engine="fastparquet",
    )
    sms_in["label"] = sms_in["label"].astype(int)
    sms_in["source"] = "india_spam_sms"

    df = pd.concat(
        [uci[["text", "label", "source"]], sms_in[["text", "label", "source"]]],
        ignore_index=True,
    )
    print(f"Raw combined SMS rows: {len(df):,}")

    df["text"] = df["text"].fillna("").astype(str).map(normalize_text)
    before_empty = len(df)
    df = df[df["text"].str.len() >= 3].copy()
    print(f"Dropped empty/too-short (<3 chars): {before_empty - len(df):,}")

    df["_norm_key"] = df["text"].str.lower()
    conflicts = df.groupby("_norm_key")["label"].nunique()
    conflict_keys = set(conflicts[conflicts > 1].index)
    if conflict_keys:
        print(f"Dropping conflicting-label duplicate messages: {len(conflict_keys):,}")
        df = df[~df["_norm_key"].isin(conflict_keys)].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["_norm_key"]).drop(columns=["_norm_key"]).reset_index(drop=True)
    print(f"Removed exact/normalized duplicates: {before_dedup - len(df):,}")
    print(f"Final Cleaned SMS rows: {len(df):,}")
    print("Label distribution:", df["label"].value_counts().to_dict())

    out_path = os.path.join(OUT_DIR, "sms_cleaned.csv")
    df.to_csv(out_path, index=False)
    print(f"Saved: {out_path}\n")
    return df


if __name__ == "__main__":
    prepare_email_dataset()
    prepare_sms_dataset()

