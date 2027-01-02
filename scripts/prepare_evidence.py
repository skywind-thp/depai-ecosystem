#!/usr/bin/env python3
"""
scripts/prepare_evidence.py
---------------------------
Thu thập git diff + log test cục bộ, loại trừ file nhạy cảm, che các mẫu secret phổ biến,
cắt gọn để khớp giới hạn ngữ cảnh của ChatGPT Go và xuất JSON cho tool `submit_result`.

Mã thoát:
  0: Đóng gói thành công, không phát hiện mẫu secret trong diff hoặc file nhạy cảm.
  2: Đã che/loại trừ secret hoặc file nhạy cảm (vẫn xuất JSON đã lọc để kiểm tra / ESCALATE).
  1: Lỗi đầu vào hoặc lỗi Git.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ALLOWED_ENV_TEMPLATES = frozenset({
    ".env.example",
    ".env.sample",
    ".env.template",
})

SENSITIVE_SUFFIXES = frozenset({
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".jks",
    ".kdbx",
    ".keystore",
})

SENSITIVE_BASENAMES = frozenset({
    "id_rsa",
    "id_ed25519",
    "id_ecdsa",
    "credentials.json",
    "service-account.json",
})

SECRET_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "PRIVATE_KEY",
        re.compile(
            r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----"
        ),
    ),
    ("OPENAI_KEY", re.compile(r"\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}\b")),
    (
        "GITHUB_TOKEN",
        re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b"),
    ),
    ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z_-]{30,}\b")),
    ("AWS_ACCESS_KEY", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("SLACK_TOKEN", re.compile(r"\bxox[baprs]-[0-9A-Za-z-]{10,}\b")),
    ("STRIPE_KEY", re.compile(r"\b(?:sk|rk|pk)_(?:live|test)_[0-9A-Za-z]{16,}\b")),
    ("TELEGRAM_TOKEN", re.compile(r"\b\d{8,12}:[A-Za-z0-9_-]{30,}\b")),
    (
        "JWT",
        re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"),
    ),
    (
        "AUTH_HEADER",
        re.compile(r"(?i)(authorization\s*[:=]\s*(?:bearer|basic)\s+)[A-Za-z0-9\-._~+/]+=*"),
    ),
    ("BEARER_TOKEN", re.compile(r"(?i)\b(bearer\s+)[A-Za-z0-9\-._~+/]{20,}=*")),
)

URL_CRED_RE = re.compile(r"([a-zA-Z][a-zA-Z0-9+.-]*://[^:\s/@\"']+:)([^@\s\"']+)(@)")

KV_SECRET_RE = re.compile(
    r"""(?i)(["']?(?:api[_-]?key|secret[_-]?key|client[_-]?secret|access[_-]?token|"""
    r"""refresh[_-]?token|auth[_-]?token|private[_-]?key|password|passwd|db[_-]?pass|"""
    r"""openai[_-]?api[_-]?key|gemini[_-]?api[_-]?key|anthropic[_-]?api[_-]?key|"""
    r"""webhook[_-]?secret|signing[_-]?secret|aws[_-]?secret[_-]?access[_-]?key)["']?\s*[:=]\s*)"""
    r"""(["']?)([^"'\s,;}\]\n]{6,})\2"""
)

IGNORE_KV_VALUES = frozenset({
    "none", "null", "true", "false", "changeme", "example", "your_key_here",
})


def redact_text(text: str) -> tuple[str, dict[str, int]]:
    hits: dict[str, int] = {}
    out = text

    def bump(label: str, n: int = 1) -> None:
        hits[label] = hits.get(label, 0) + n

    for label, pattern in SECRET_PATTERNS:
        if label in {"AUTH_HEADER", "BEARER_TOKEN"}:
            def _repl_auth(m: re.Match[str], lbl: str = label) -> str:
                bump(lbl)
                return f"{m.group(1)}[REDACTED:{lbl}]"

            out = pattern.sub(_repl_auth, out)
        else:
            out, count = pattern.subn(f"[REDACTED:{label}]", out)
            if count:
                bump(label, count)

    def _repl_url(m: re.Match[str]) -> str:
        if m.group(2).startswith("[REDACTED"):
            return m.group(0)
        bump("URL_CREDENTIAL")
        return f"{m.group(1)}[REDACTED:URL_CREDENTIAL]{m.group(3)}"

    out = URL_CRED_RE.sub(_repl_url, out)

    def _repl_kv(m: re.Match[str]) -> str:
        val = m.group(3)
        if (
            val.startswith("[REDACTED")
            or val.lower() in IGNORE_KV_VALUES
            or val.startswith("${")
            or val.startswith("<")
            or val.startswith("os.environ")
            or val.startswith("process.env.")
            or val.startswith("env.")
        ):
            return m.group(0)
        bump("KV_SECRET")
        return f"{m.group(1)}{m.group(2)}[REDACTED:KV_SECRET]{m.group(2)}"

    out = KV_SECRET_RE.sub(_repl_kv, out)
    return out, hits


def is_sensitive_path(rel_path: str) -> bool:
    p = Path(rel_path)
    name = p.name.lower()
    if name in ALLOWED_ENV_TEMPLATES:
        return False
    if name == ".env" or name.startswith(".env.") or name.endswith(".env"):
        return True
    if name in SENSITIVE_BASENAMES:
        return True
    return p.suffix.lower() in SENSITIVE_SUFFIXES


def run_git(args: list[str], cwd: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )


def resolve_base_ref(requested: str, cwd: Path) -> str:
    candidates = [requested] if requested else ["main", "master", "origin/main"]
    for ref in candidates:
        res = run_git(["rev-parse", "--verify", ref], cwd)
        if res.returncode == 0:
            return ref
    raise RuntimeError(f"Không tìm thấy nhánh gốc ({', '.join(candidates)}). Truyền --base rõ ràng.")


def truncate_head(text: str, limit: int, label: str) -> str:
    if len(text) <= limit:
        return text
    return text[:limit] + f"\n...[TRUNCATED {label} {len(text) - limit} chars]"


def truncate_tail(text: str, limit: int, label: str) -> str:
    if len(text) <= limit:
        return text
    return f"...[TRUNCATED {label} HEAD {len(text) - limit} chars]\n" + text[-limit:]


def main() -> int:
    parser = argparse.ArgumentParser(description="Đóng gói bằng chứng Git đã lọc secret cho submit_result")
    parser.add_argument("--repo", default=".", help="Thư mục gốc repo Git")
    parser.add_argument("--base", default="main", help="Nhánh gốc để so diff (mặc định: main)")
    parser.add_argument("--log-file", default="", help="File log test cục bộ")
    parser.add_argument("--exit-code", type=int, required=True, help="Mã thoát của cổng kiểm tra cục bộ")
    parser.add_argument("--test-summary", default="", help="Tóm tắt ngắn kết quả lint/typecheck/test")
    parser.add_argument("--self-review", default="", help="Ghi chú tự phản biện read-only của Antigravity")
    parser.add_argument("--risk-flags", default="", help="Danh sách cờ rủi ro phân tách bởi dấu phẩy")
    parser.add_argument("--max-diff-chars", type=int, default=14000)
    parser.add_argument("--max-log-chars", type=int, default=4000)
    parser.add_argument("--max-files", type=int, default=50, help="Giới hạn số file lấy patch đầy đủ")
    parser.add_argument("--out", default="", help="Ghi JSON ra file (mặc định in ra stdout)")
    args = parser.parse_args()

    repo = Path(args.repo).expanduser().resolve()
    sha_res = run_git(["rev-parse", "HEAD"], repo)
    if sha_res.returncode != 0:
        print(f"Lỗi git rev-parse HEAD: {sha_res.stderr.strip()}", file=sys.stderr)
        return 1
    commit_sha = sha_res.stdout.strip()

    try:
        base_ref = resolve_base_ref(args.base, repo)
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    branch_res = run_git(["branch", "--show-current"], repo)
    branch_name = branch_res.stdout.strip()
    diff_range = f"{base_ref}...HEAD"

    warnings: list[str] = []
    dirty_res = run_git(["status", "--porcelain"], repo)
    if dirty_res.returncode == 0 and dirty_res.stdout.strip():
        warnings.append("dirty_worktree: còn thay đổi chưa commit không nằm trong commit_sha")

    stat_res = run_git(["diff", "--stat", diff_range], repo)
    raw_stat = stat_res.stdout.strip() if stat_res.returncode == 0 else ""

    names_res = run_git(["diff", "--name-only", diff_range], repo)
    all_files = [line.strip() for line in names_res.stdout.splitlines() if line.strip()]
    sensitive_files = [f for f in all_files if is_sensitive_path(f)]
    safe_files = [f for f in all_files if not is_sensitive_path(f)]

    raw_diff = ""
    if safe_files:
        selected = safe_files[: args.max_files]
        if len(safe_files) > args.max_files:
            warnings.append(f"diff_files_capped: chỉ lấy patch {args.max_files}/{len(safe_files)} file đầu")
        diff_res = run_git(["diff", "--unified=3", diff_range, "--", *selected], repo)
        if diff_res.returncode == 0:
            raw_diff = diff_res.stdout
        else:
            warnings.append(f"git_diff_error: {diff_res.stderr.strip()[:200]}")

    raw_log = ""
    if args.log_file:
        log_path = Path(args.log_file).expanduser()
        if log_path.is_file():
            raw_log = log_path.read_text(encoding="utf-8", errors="replace")
        else:
            warnings.append(f"log_file_not_found: {args.log_file}")

    clean_diff, diff_hits = redact_text(raw_diff)
    clean_log, log_hits = redact_text(raw_log)
    clean_stat, stat_hits = redact_text(raw_stat)
    clean_summary, summary_hits = redact_text(args.test_summary)
    clean_review, review_hits = redact_text(args.self_review)

    risk_flags = {f.strip() for f in args.risk_flags.split(",") if f.strip()}
    if sensitive_files:
        risk_flags.add("sensitive_file_touched")
    if diff_hits:
        risk_flags.add("secret_in_diff")

    evidence: dict[str, Any] = {
        "commit_sha": commit_sha,
        "branch_name": branch_name,
        "base_ref": base_ref,
        "exit_code": args.exit_code,
        "changed_files_count": len(all_files),
        "skipped_sensitive_files": sensitive_files,
        "diff_stat": truncate_head(clean_stat, 2000, "STAT"),
        "diff": truncate_head(clean_diff, args.max_diff_chars, "DIFF"),
        "test_summary": truncate_head(clean_summary, 500, "SUMMARY"),
        "test_log": truncate_tail(clean_log, args.max_log_chars, "LOG"),
        "self_review": truncate_head(clean_review, 2000, "SELF_REVIEW"),
        "risk_flags": sorted(risk_flags),
        "warnings": warnings,
        "redaction_summary": {
            "diff_hits": diff_hits,
            "log_hits": log_hits,
            "other_hits": {
                k: stat_hits.get(k, 0) + summary_hits.get(k, 0) + review_hits.get(k, 0)
                for k in set(stat_hits) | set(summary_hits) | set(review_hits)
            },
        },
    }

    output = json.dumps(evidence, ensure_ascii=False, indent=2)
    if args.out:
        out_path = Path(args.out).expanduser()
        out_path.write_text(output, encoding="utf-8")
    else:
        print(output)

    if diff_hits or sensitive_files:
        print(
            f"CẢNH BÁO: phát hiện mẫu secret trong diff ({diff_hits}) hoặc file nhạy cảm ({sensitive_files}). "
            "Không nộp để tự APPROVE.",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
