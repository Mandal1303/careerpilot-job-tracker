import express from 'express';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const execFileAsync = promisify(execFile);
const app = express();
const PORT = Number(process.env.API_PORT || 3001);

app.use(express.json({ limit: '10mb' }));

const DATA_DIR = path.resolve(process.cwd(), 'data');
const TRACKER_FILE = path.join(DATA_DIR, 'tracker.json');

export type JobStatus =
  | 'discovered'
  | 'pending_approval'
  | 'approved'
  | 'applied'
  | 'hr_action'
  | 'interviewing'
  | 'offer'
  | 'rejected';

export interface BotActivityItem {
  id: string;
  timestamp: string;
  action: string;
  jobTitle?: string;
  company?: string;
  status: 'running' | 'waiting_input' | 'completed' | 'skipped';
  detail: string;
}

export interface BotState {
  status: 'idle' | 'scanning' | 'applying' | 'waiting_user_input';
  currentJobTitle: string | null;
  currentCompany: string | null;
  currentStep: string | null;
  currentUrl: string | null;
  blockerMessage: string | null;
  updatedAt: string;
  logs: BotActivityItem[];
}

export interface ColdEmailDraft {
  to: string;
  hiringManagerName: string;
  hiringManagerTitle: string;
  emailSource: string;
  subject: string;
  body: string;
  gmailDraftId?: string;
  approvalStatus: 'pending' | 'approved' | 'sent' | 'rejected';
}

export interface ResumeAlignment {
  matchScore: number;
  alignedSkills: string[];
  missingKeywords: string[];
  tailoredSummary: string;
  tailoredBullets: string[];
  approvalStatus: 'aligned' | 'pending' | 'approved' | 'rejected';
}

export interface TrackedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  postedAgo: string;
  postedAt: string;
  linkedinUrl: string;
  easyApply: boolean;
  description: string;
  status: JobStatus;
  alignment: ResumeAlignment;
  coldEmail: ColdEmailDraft;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeProfile {
  fileName: string;
  rawText: string;
  fullName: string;
  targetRole: string;
  skills: string[];
  updatedAt: string;
}

export interface TrackerState {
  integrations: {
    gmail: {
      connected: boolean;
      email: string;
    };
    linkedin: {
      connected: boolean;
      profileHint: string;
      lastScanAt: string | null;
    };
    automation: {
      enabled: boolean;
      dailyTime: string;
      timezone: string;
      stopOnOffer: boolean;
      lastRunAt: string | null;
    };
  };
  resume: ResumeProfile | null;
  bot?: BotState;
  jobs: TrackedJob[];
}

const DEFAULT_STATE: TrackerState = {
  integrations: {
    gmail: {
      connected: true,
      email: 'mandalritik3421@gmail.com',
    },
    linkedin: {
      connected: false,
      profileHint: 'Sign in via Antigravity Browser',
      lastScanAt: null,
    },
    automation: {
      enabled: true,
      dailyTime: '09:00',
      timezone: 'Asia/Kolkata',
      stopOnOffer: true,
      lastRunAt: null,
    },
  },
  resume: null,
  jobs: [],
};

function ensureDataFile(): TrackerState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(TRACKER_FILE)) {
    fs.writeFileSync(TRACKER_FILE, JSON.stringify(DEFAULT_STATE, null, 2), 'utf-8');
    return structuredClone(DEFAULT_STATE);
  }
  try {
    const raw = fs.readFileSync(TRACKER_FILE, 'utf-8');
    return JSON.parse(raw) as TrackerState;
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState(state: TrackerState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(TRACKER_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function extractSkillsFromText(text: string): string[] {
  const known = [
    'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Go', 'Java',
    'Next.js', 'Tailwind CSS', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker',
    'Kubernetes', 'AWS', 'GCP', 'Azure', 'GraphQL', 'REST API', 'CI/CD',
    'Machine Learning', 'LLM', 'GenAI', 'Express', 'Vite', 'SQL', 'Git',
    'Product Management', 'System Design', 'Microservices', 'FastAPI', 'Django',
  ];
  const lower = text.toLowerCase();
  const found = known.filter((s) => lower.includes(s.toLowerCase()));
  return found.length > 0 ? found : ['Full-Stack Development', 'TypeScript', 'Problem Solving'];
}

async function generateTailoringWithAI(
  resume: ResumeProfile,
  job: TrackedJob
): Promise<{ alignment: ResumeAlignment; coldEmail: ColdEmailDraft }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a career coach and technical recruiter.
Candidate Resume:
${resume.rawText.slice(0, 4000)}

Job Title: ${job.title}
Company: ${job.company}
Hiring Manager: ${job.coldEmail.hiringManagerName} (${job.coldEmail.hiringManagerTitle})
Job Description:
${job.description.slice(0, 4000)}

Return strictly valid JSON with:
{
  "matchScore": number (0-100),
  "alignedSkills": string[],
  "missingKeywords": string[],
  "tailoredSummary": string (2-3 crisp sentences aligning the candidate to this JD without fabricating experience),
  "tailoredBullets": string[] (3-4 tailored resume bullet points emphasizing relevant skills/projects),
  "coldEmailSubject": string,
  "coldEmailBody": string (concise, high-signal 120-word cold email to the hiring manager)
}`;
      const resp = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse(resp.text || '{}');
      const score = Number(parsed.matchScore ?? 72);
      return {
        alignment: {
          matchScore: score,
          alignedSkills: Array.isArray(parsed.alignedSkills) ? parsed.alignedSkills : resume.skills.slice(0, 5),
          missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords : [],
          tailoredSummary: parsed.tailoredSummary || '',
          tailoredBullets: Array.isArray(parsed.tailoredBullets) ? parsed.tailoredBullets : [],
          approvalStatus: score >= 85 ? 'aligned' : 'pending',
        },
        coldEmail: {
          ...job.coldEmail,
          subject: parsed.coldEmailSubject || `Application for ${job.title} at ${job.company}`,
          body: parsed.coldEmailBody || job.coldEmail.body,
          approvalStatus: 'pending',
        },
      };
    } catch (err) {
      console.error('Gemini tailoring fallback triggered:', err);
    }
  }

  // Deterministic fallback when GEMINI_API_KEY is not configured
  const jdSkills = extractSkillsFromText(job.description);
  const resumeLower = resume.rawText.toLowerCase();
  const aligned = jdSkills.filter((s) => resumeLower.includes(s.toLowerCase()));
  const missing = jdSkills.filter((s) => !resumeLower.includes(s.toLowerCase()));
  const score = jdSkills.length > 0 ? Math.round((aligned.length / jdSkills.length) * 100) : 70;

  return {
    alignment: {
      matchScore: Math.max(45, Math.min(95, score)),
      alignedSkills: aligned.length ? aligned : resume.skills.slice(0, 4),
      missingKeywords: missing,
      tailoredSummary: `${resume.targetRole || 'Engineer'} with hands-on experience in ${aligned.join(', ') || resume.skills.slice(0, 3).join(', ')}, tailored for ${job.title} at ${job.company}${missing.length ? ` with focus on ${missing.slice(0, 3).join(', ')}` : ''}.`,
      tailoredBullets: [
        `Highlighted ${aligned.slice(0, 3).join(', ') || 'core engineering'} achievements directly matching ${job.company}'s ${job.title} requirements.`,
        ...(missing.length > 0
          ? [`Reframed project experience to surface transferable depth in ${missing.slice(0, 3).join(', ')}.`]
          : []),
        `Prepared ATS-aligned keyword profile (${Math.max(45, score)}% JD match) awaiting your 9:00 AM approval.`,
      ],
      approvalStatus: score >= 85 ? 'aligned' : 'pending',
    },
    coldEmail: {
      ...job.coldEmail,
      subject: `${job.title} at ${job.company} — ${resume.fullName || 'Candidate'}`,
      body: `Hi ${job.coldEmail.hiringManagerName || 'there'},\n\nI saw your recent ${job.title} posting at ${job.company} and wanted to reach out directly. My background in ${aligned.slice(0, 3).join(', ') || resume.skills.slice(0, 3).join(', ')} aligns closely with what your team is building.\n\nI've attached my tailored resume and would welcome a brief 10-minute chat this week.\n\nBest regards,\n${resume.fullName || 'Candidate'}`,
      approvalStatus: 'pending',
    },
  };
}

app.get('/api/state', (_req, res) => {
  const state = ensureDataFile();
  res.json(state);
});

app.post('/api/integrations', (req, res) => {
  const state = ensureDataFile();
  const { linkedin, automation, gmail } = req.body;
  if (linkedin) {
    state.integrations.linkedin = { ...state.integrations.linkedin, ...linkedin };
  }
  if (automation) {
    state.integrations.automation = { ...state.integrations.automation, ...automation };
  }
  if (gmail) {
    state.integrations.gmail = { ...state.integrations.gmail, ...gmail };
  }
  saveState(state);
  res.json(state);
});

app.post('/api/resume', (req, res) => {
  const state = ensureDataFile();
  const { fileName, rawText, fullName, targetRole } = req.body as {
    fileName?: string;
    rawText?: string;
    fullName?: string;
    targetRole?: string;
  };
  if (!rawText || !rawText.trim()) {
    res.status(400).json({ error: 'Resume text is required.' });
    return;
  }
  const skills = extractSkillsFromText(rawText);
  state.resume = {
    fileName: fileName || 'resume.txt',
    rawText: rawText.trim(),
    fullName: fullName || rawText.trim().split('\n')[0]?.slice(0, 60) || 'Candidate',
    targetRole: targetRole || 'Software Engineer',
    skills,
    updatedAt: new Date().toISOString(),
  };
  saveState(state);
  res.json(state);
});

app.post('/api/jobs', async (req, res) => {
  const state = ensureDataFile();
  const incoming = Array.isArray(req.body.jobs) ? req.body.jobs : [req.body];
  const now = new Date().toISOString();

  const added: TrackedJob[] = [];
  for (const item of incoming) {
    const id = item.id || `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let job: TrackedJob = {
      id,
      title: item.title || 'Untitled Role',
      company: item.company || 'Unknown Company',
      location: item.location || 'Remote',
      postedAgo: item.postedAgo || 'Recently (<24h)',
      postedAt: item.postedAt || now,
      linkedinUrl: item.linkedinUrl || 'https://www.linkedin.com/jobs/',
      easyApply: Boolean(item.easyApply),
      description: item.description || '',
      status: item.status || 'pending_approval',
      alignment: item.alignment || {
        matchScore: 70,
        alignedSkills: [],
        missingKeywords: [],
        tailoredSummary: '',
        tailoredBullets: [],
        approvalStatus: 'pending',
      },
      coldEmail: item.coldEmail || {
        to: item.hiringManagerEmail || '',
        hiringManagerName: item.hiringManagerName || 'Hiring Manager',
        hiringManagerTitle: item.hiringManagerTitle || 'Hiring Manager',
        emailSource: item.emailSource || 'Company domain pattern / LinkedIn post',
        subject: `Application for ${item.title || 'Role'} at ${item.company || 'Company'}`,
        body: '',
        approvalStatus: 'pending',
      },
      notes: item.notes || '',
      createdAt: now,
      updatedAt: now,
    };

    if (state.resume && (!item.alignment?.tailoredSummary || !item.coldEmail?.body)) {
      const tailored = await generateTailoringWithAI(state.resume, job);
      job.alignment = tailored.alignment;
      job.coldEmail = tailored.coldEmail;
    }

    state.jobs.unshift(job);
    added.push(job);
  }

  saveState(state);
  res.json({ added, state });
});

app.patch('/api/jobs/:id', (req, res) => {
  const state = ensureDataFile();
  const idx = state.jobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  const existing = state.jobs[idx];
  const patch = req.body;
  state.jobs[idx] = {
    ...existing,
    ...patch,
    alignment: patch.alignment ? { ...existing.alignment, ...patch.alignment } : existing.alignment,
    coldEmail: patch.coldEmail ? { ...existing.coldEmail, ...patch.coldEmail } : existing.coldEmail,
    updatedAt: new Date().toISOString(),
  };
  saveState(state);
  res.json({ job: state.jobs[idx], state });
});

app.delete('/api/jobs/:id', (req, res) => {
  const state = ensureDataFile();
  state.jobs = state.jobs.filter((j) => j.id !== req.params.id);
  saveState(state);
  res.json(state);
});

app.post('/api/jobs/:id/tailor', async (req, res) => {
  const state = ensureDataFile();
  const idx = state.jobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  if (!state.resume) {
    res.status(400).json({ error: 'Upload a resume first before tailoring.' });
    return;
  }
  const tailored = await generateTailoringWithAI(state.resume, state.jobs[idx]);
  state.jobs[idx] = {
    ...state.jobs[idx],
    alignment: tailored.alignment,
    coldEmail: tailored.coldEmail,
    status: 'pending_approval',
    updatedAt: new Date().toISOString(),
  };
  saveState(state);
  res.json({ job: state.jobs[idx], state });
});

app.post('/api/jobs/:id/gmail-draft', async (req, res) => {
  const state = ensureDataFile();
  const idx = state.jobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  const job = state.jobs[idx];
  const to = job.coldEmail.to?.trim();
  if (!to) {
    res.status(400).json({ error: 'Hiring manager email is required to create a Gmail draft.' });
    return;
  }

  const tmpFile = path.join(DATA_DIR, `draft_${job.id}.md`);
  fs.writeFileSync(tmpFile, job.coldEmail.body, 'utf-8');

  try {
    const { stdout } = await execFileAsync('gmail', [
      'mutate',
      'create-draft',
      '--to',
      to,
      '--subject',
      job.coldEmail.subject,
      '--md',
      '--body-file',
      tmpFile,
    ]);
    fs.unlinkSync(tmpFile);
    state.jobs[idx].coldEmail.gmailDraftId = stdout.trim() || `draft_${Date.now()}`;
    state.jobs[idx].updatedAt = new Date().toISOString();
    saveState(state);
    res.json({ ok: true, output: stdout.trim(), job: state.jobs[idx], state });
  } catch (err: any) {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    res.status(500).json({
      error: 'Could not invoke gmail CLI directly from local server; ask Antigravity to sync drafts to Gmail.',
      details: err?.message || String(err),
    });
  }
});

app.post('/api/bot', (req, res) => {
  const state = ensureDataFile();
  const prevBot: BotState = state.bot || {
    status: 'idle',
    currentJobTitle: null,
    currentCompany: null,
    currentStep: null,
    currentUrl: null,
    blockerMessage: null,
    updatedAt: new Date().toISOString(),
    logs: [],
  };
  const { appendLog, ...botPatch } = req.body;
  const nextLogs = appendLog
    ? [
        {
          id: `log_${Date.now()}`,
          timestamp: new Date().toISOString(),
          ...appendLog,
        },
        ...prevBot.logs,
      ].slice(0, 50)
    : prevBot.logs;
  state.bot = {
    ...prevBot,
    ...botPatch,
    logs: nextLogs,
    updatedAt: new Date().toISOString(),
  };
  saveState(state);
  res.json(state);
});

app.post('/api/sync-gmail', async (_req, res) => {
  const state = ensureDataFile();
  try {
    const { stdout } = await execFileAsync('gmail', [
      'readonly',
      'search',
      'newer_than:7d (interview OR application OR unfortunately OR shortlisted)',
      '--max',
      '10',
      '--json',
    ]);
    res.json({ ok: true, results: JSON.parse(stdout || '[]'), state });
  } catch (err: any) {
    res.status(500).json({
      error: 'Gmail sync unavailable from local server; ask Antigravity to check Gmail updates.',
      details: err?.message || String(err),
    });
  }
});

app.listen(PORT, () => {
  ensureDataFile();
  console.log(`Job Tracker API running on http://localhost:${PORT}`);
});
