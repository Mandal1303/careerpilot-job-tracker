"""
100% Open-Source Daily 9:00 AM IST Job Application Tracker Runner.
Runs in GitHub Actions (free tier) even when your laptop is powered off.

Dependencies (all open-source & free):
  pip install python-jobspy google-genai google-api-python-client google-auth-oauthlib
"""

import json
import os
import re
import base64
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.mime.text import MIMEText
from pathlib import Path
from typing import Any

TRACKER_PATH = Path(__file__).resolve().parent.parent / "data" / "tracker.json"


def load_tracker() -> dict[str, Any]:
    with TRACKER_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_tracker(state: dict[str, Any]) -> None:
    TRACKER_PATH.parent.mkdir(parents=True, exist_ok=True)
    with TRACKER_PATH.open("w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)


def extract_skills(text: str, candidate_skills: list[str]) -> tuple[list[str], list[str], int]:
    lower = text.lower()
    aligned = [s for s in candidate_skills if s.lower() in lower]
    common_jd = [
        "SQL", "JavaScript", "Jira", "Confluence", "BRDs", "FRDs",
        "UAT", "API", "HRMS", "ATS", "LMS", "Agile", "Scrum", "Power BI", "Excel",
    ]
    missing = [k for k in common_jd if k.lower() in lower and k.lower() not in " ".join(aligned).lower()]
    score = min(95, max(50, int(60 + len(aligned) * 6 - len(missing) * 3)))
    return aligned or candidate_skills[:4], missing[:5], score


def tailor_with_gemini_or_fallback(
    resume: dict[str, Any], job: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, Any]]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            from google import genai  # type: ignore

            client = genai.Client(api_key=api_key)
            prompt = (
                f"Candidate Resume:\n{resume.get('rawText', '')[:3500]}\n\n"
                f"Job: {job['title']} at {job['company']} ({job['location']})\n"
                f"JD:\n{job['description'][:3500]}\n\n"
                "Return strict JSON with keys: matchScore (int 0-100), alignedSkills (list[str]), "
                "missingKeywords (list[str]), tailoredSummary (str), tailoredBullets (list[str]), "
                "coldEmailSubject (str), coldEmailBody (str, max 130 words, truthful to resume)."
            )
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
            parsed = json.loads(resp.text or "{}")
            score = int(parsed.get("matchScore", 75))
            return (
                {
                    "matchScore": score,
                    "alignedSkills": parsed.get("alignedSkills", resume.get("skills", [])[:5]),
                    "missingKeywords": parsed.get("missingKeywords", []),
                    "tailoredSummary": parsed.get("tailoredSummary", ""),
                    "tailoredBullets": parsed.get("tailoredBullets", []),
                    "approvalStatus": "aligned" if score >= 85 else "pending",
                },
                {
                    "to": "",
                    "hiringManagerName": "Hiring Team",
                    "hiringManagerTitle": f"{job['company']} Recruiting",
                    "emailSource": "Add hiring manager email before sending",
                    "subject": parsed.get("coldEmailSubject", f"{job['title']} — {resume.get('fullName', 'Candidate')}"),
                    "body": parsed.get("coldEmailBody", ""),
                    "approvalStatus": "pending",
                },
            )
        except Exception as exc:
            print(f"Gemini fallback triggered for {job['title']}: {exc}")

    skills = resume.get("skills", ["Business Analysis", "SQL", "UAT", "SaaS Implementation"])
    aligned, missing, score = extract_skills(job["description"], skills)
    full_name = resume.get("fullName", "Ritik Mandal")
    alignment = {
        "matchScore": score,
        "alignedSkills": aligned,
        "missingKeywords": missing,
        "tailoredSummary": (
            f"Business Analyst & SaaS Implementation specialist with 3+ years of experience in "
            f"{', '.join(aligned[:4])}, tailored for {job['title']} at {job['company']}."
        ),
        "tailoredBullets": [
            f"Aligned enterprise SaaS implementation track record (Flipkart, Deloitte, Pearson) to {job['company']}'s requirements.",
            f"Highlighted hands-on delivery in {', '.join(aligned[:3])} through UAT and go-live.",
        ],
        "approvalStatus": "aligned" if score >= 85 else "pending",
    }
    cold_email = {
        "to": "",
        "hiringManagerName": "Hiring Team",
        "hiringManagerTitle": f"{job['company']} Recruiting",
        "emailSource": "Add hiring manager email before sending",
        "subject": f"{job['title']} at {job['company']} — {full_name}",
        "body": (
            f"Hi {job['company']} Hiring Team,\n\n"
            f"I saw your recent {job['title']} opening and wanted to reach out directly. "
            f"With 3+ years of experience as a Business Analyst & Implementation Associate delivering enterprise SaaS "
            f"rollouts for Flipkart, Deloitte, and Pearson ({', '.join(aligned[:3])}), I'd love to connect.\n\n"
            f"Best regards,\n{full_name}\nmandalritik3421@gmail.com"
        ),
        "approvalStatus": "pending",
    }
    return alignment, cold_email


def resolve_hiring_email(
    company: str, description: str, scraped_emails: Any = None
) -> tuple[str, str, str]:
    """
    Resolve hiring/recruiting email using:
    1) Emails already present in the JD / jobspy output
    2) Optional Hunter.io free-tier API (HUNTER_API_KEY)
    3) Open-source public company website crawler (/careers, /contact)
    """
    if scraped_emails and isinstance(scraped_emails, (list, tuple)) and len(scraped_emails) > 0:
        first = str(scraped_emails[0]).strip()
        if "@" in first:
            return first, f"{company} Hiring Team", "Extracted from job posting"

    jd_matches = re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", description)
    for email in jd_matches:
        if not email.lower().endswith(("example.com", "sentry.io", "wixpress.com")):
            return email, f"{company} Hiring Team", "Found in job description"

    hunter_key = os.getenv("HUNTER_API_KEY", "").strip()
    if hunter_key and company:
        try:
            q = urllib.parse.urlencode({"company": company, "api_key": hunter_key, "limit": 5})
            req = urllib.request.Request(
                f"https://api.hunter.io/v2/domain-search?{q}",
                headers={"User-Agent": "CareerPilot-OSS/1.0"},
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                emails = data.get("data", {}).get("emails", [])
                # Prefer HR / recruiting / management contacts
                emails_sorted = sorted(
                    emails,
                    key=lambda e: 0
                    if any(
                        k in (e.get("position") or "").lower()
                        for k in ("recruit", "talent", "hr", "hiring", "people", "founder")
                    )
                    else 1,
                )
                if emails_sorted:
                    best = emails_sorted[0]
                    name = " ".join(
                        p for p in [best.get("first_name"), best.get("last_name")] if p
                    ).strip() or f"{company} Hiring Team"
                    return best["value"], name, "Hunter.io Domain Search (Free Tier)"
        except Exception as exc:
            print(f"Hunter.io lookup skipped for {company}: {exc}")

    # Open-source public website fallback
    slug = re.sub(r"[^a-z0-9]", "", company.lower().split("pvt")[0].split("ltd")[0].split("inc")[0])
    if len(slug) >= 3:
        for tld in ("com", "in", "ai", "io"):
            for path in ("/contact", "/careers", ""):
                url = f"https://{slug}.{tld}{path}"
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                    with urllib.request.urlopen(req, timeout=4) as resp:
                        html = resp.read(150000).decode("utf-8", errors="ignore")
                        found = re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", html)
                        preferred = [
                            e
                            for e in found
                            if any(
                                k in e.lower()
                                for k in ("career", "job", "hr", "talent", "recruit", "hiring", "contact", "info")
                            )
                        ]
                        if preferred:
                            return preferred[0], f"{company} Hiring Team", f"Public company site ({url})"
                except Exception:
                    continue

    return "", f"{company} Hiring Team", "No public email found — apply via LinkedIn/Careers portal"


def create_gmail_draft(to: str, subject: str, body: str) -> str | None:
    client_id = os.getenv("GMAIL_CLIENT_ID")
    client_secret = os.getenv("GMAIL_CLIENT_SECRET")
    refresh_token = os.getenv("GMAIL_REFRESH_TOKEN")
    if not (client_id and client_secret and refresh_token and to):
        return None
    try:
        from google.oauth2.credentials import Credentials  # type: ignore
        from googleapiclient.discovery import build  # type: ignore

        creds = Credentials(
            token=None,
            refresh_token=refresh_token,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=client_id,
            client_secret=client_secret,
            scopes=["https://www.googleapis.com/auth/gmail.compose"],
        )
        service = build("gmail", "v1", credentials=creds)
        msg = MIMEText(body)
        msg["to"] = to
        msg["subject"] = subject
        raw = base64.urlsafe_b64encode(msg.as_bytes()).decode("utf-8")
        draft = service.users().drafts().create(userId="me", body={"message": {"raw": raw}}).execute()
        return draft.get("id")
    except Exception as exc:
        print(f"Gmail draft skipped: {exc}")
        return None


def main() -> None:
    state = load_tracker()
    automation = state.get("integrations", {}).get("automation", {})
    if not automation.get("enabled", True):
        print("Automation is paused. Exiting.")
        return
    if automation.get("stopOnOffer", True) and any(j.get("status") == "offer" for j in state.get("jobs", [])):
        print("Offer received! Stopping daily automation as requested.")
        return

    resume = state.get("resume")
    if not resume:
        print("No resume found in data/tracker.json. Exiting.")
        return

    from jobspy import scrape_jobs  # type: ignore

    existing_urls = {j.get("linkedinUrl") for j in state.get("jobs", [])}
    searches = [
        ("Business Analyst", "India"),
        ("Implementation Associate", "India"),
        ("Business Analyst", "Goa, India"),
    ]

    new_count = 0
    now_iso = datetime.now(timezone.utc).isoformat()

    for term, loc in searches:
        try:
            df = scrape_jobs(
                site_name=["linkedin", "indeed"],
                search_term=term,
                location=loc,
                results_wanted=5,
                hours_old=24,
                country_indeed="India",
            )
        except Exception as exc:
            print(f"Search failed for {term} in {loc}: {exc}")
            continue

        for _, row in df.iterrows():
            url = str(row.get("job_url") or "")
            if not url or url in existing_urls:
                continue
            existing_urls.add(url)
            title = str(row.get("title") or "Business Analyst")
            company = str(row.get("company") or "Unknown Company")
            location = str(row.get("location") or loc)
            desc = str(row.get("description") or f"{title} at {company}")

            job_stub = {"title": title, "company": company, "location": location, "description": desc}
            alignment, cold_email = tailor_with_gemini_or_fallback(resume, job_stub)
            if not cold_email.get("to"):
                to_email, hm_name, source = resolve_hiring_email(company, desc, row.get("emails"))
                if to_email:
                    cold_email["to"] = to_email
                    cold_email["hiringManagerName"] = hm_name
                cold_email["emailSource"] = source
            draft_id = create_gmail_draft(cold_email["to"], cold_email["subject"], cold_email["body"])
            if draft_id:
                cold_email["gmailDraftId"] = draft_id

            state["jobs"].insert(
                0,
                {
                    "id": f"job_{int(datetime.now().timestamp())}_{new_count}",
                    "title": title,
                    "company": company,
                    "location": location,
                    "postedAgo": "Last 24h",
                    "postedAt": now_iso,
                    "linkedinUrl": url,
                    "easyApply": False,
                    "description": desc[:2500],
                    "status": "pending_approval",
                    "alignment": alignment,
                    "coldEmail": cold_email,
                    "notes": "Auto-discovered via open-source 24h cloud runner.",
                    "createdAt": now_iso,
                    "updatedAt": now_iso,
                },
            )
            new_count += 1

    state["integrations"]["automation"]["lastRunAt"] = now_iso
    save_tracker(state)
    print(f"Added {new_count} new 24h jobs to data/tracker.json.")


if __name__ == "__main__":
    main()
