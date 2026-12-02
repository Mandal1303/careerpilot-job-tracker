import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  GripVertical,
  LayoutGrid,
  Linkedin,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { JobStatus, TrackedJob, TrackerState } from './types/tracker';

type NavId = 'kanban' | 'queue' | 'resume' | 'automation';

const KANBAN_COLUMNS: {
  id: JobStatus;
  title: string;
  accent: string;
  badge: string;
}[] = [
  {
    id: 'pending_approval',
    title: 'Pending 9AM',
    accent: 'border-t-amber-400',
    badge: 'bg-amber-500/15 text-amber-300',
  },
  {
    id: 'applied',
    title: 'Applied',
    accent: 'border-t-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300',
  },
  {
    id: 'hr_action',
    title: 'HR Took Action',
    accent: 'border-t-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300',
  },
  {
    id: 'interviewing',
    title: 'Interview',
    accent: 'border-t-violet-400',
    badge: 'bg-violet-500/15 text-violet-300',
  },
  {
    id: 'offer',
    title: 'Offer',
    accent: 'border-t-gold',
    badge: 'bg-gold/20 text-gold',
  },
  {
    id: 'rejected',
    title: 'Rejected',
    accent: 'border-t-rose-400',
    badge: 'bg-rose-500/15 text-rose-300',
  },
];

const STATUS_LABELS: Record<JobStatus, string> = {
  discovered: 'Discovered (<24h)',
  pending_approval: 'Pending 9AM',
  approved: 'Approved',
  applied: 'Applied',
  hr_action: 'HR Took Action',
  interviewing: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

export default function App() {
  const [state, setState] = useState<TrackerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeNav, setActiveNav] = useState<NavId>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [draggedJobId, setDraggedJobId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<JobStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);

  // Resume form
  const [resumeName, setResumeName] = useState('');
  const [fullName, setFullName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [savingResume, setSavingResume] = useState(false);

  // Add job modal
  const [showAddJob, setShowAddJob] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    company: '',
    location: '',
    linkedinUrl: '',
    hiringManagerName: '',
    hiringManagerEmail: '',
    description: '',
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      let res = await fetch('/api/state');
      if (!res.ok) {
        res = await fetch('./data/tracker.json');
      }
      const data = (await res.json()) as TrackerState;
      setState(data);
      if (data.resume) {
        setResumeName(data.resume.fileName);
        setFullName(data.resume.fullName);
        setTargetRole(data.resume.targetRole);
        setResumeText(data.resume.rawText);
      }
    } catch {
      try {
        const fallback = await fetch('./data/tracker.json');
        if (fallback.ok) {
          const data = (await fallback.json()) as TrackerState;
          setState(data);
          return;
        }
      } catch {
        // ignore
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
    const timer = setInterval(fetchState, 5000);
    return () => clearInterval(timer);
  }, [fetchState]);

  const handlePatchJob = async (
    id: string,
    patch: Record<string, unknown>,
    message?: string
  ) => {
    // Optimistic local update (also works seamlessly on static GitHub Pages)
    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === id
            ? {
                ...j,
                ...patch,
                alignment: patch.alignment
                  ? { ...j.alignment, ...(patch.alignment as object) }
                  : j.alignment,
                coldEmail: patch.coldEmail
                  ? { ...j.coldEmail, ...(patch.coldEmail as object) }
                  : j.coldEmail,
              }
            : j
        ),
      };
    });
    if (message) notify(message);

    try {
      const res = await fetch(`/api/jobs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = await res.json();
        setState(data.state);
      }
    } catch {
      // Static hosting mode: keep optimistic update
    }
  };

  const handleDeleteJob = async (id: string) => {
    setState((prev) =>
      prev ? { ...prev, jobs: prev.jobs.filter((j) => j.id !== id) } : prev
    );
    if (selectedJobId === id) setSelectedJobId(null);
    notify('Job removed.');
    try {
      await fetch(`/api/jobs/${id}`, { method: 'DELETE' });
    } catch {
      // ignore in static mode
    }
  };

  const handleSaveGmailDraft = async (id: string) => {
    try {
      const res = await fetch(`/api/jobs/${id}/gmail-draft`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setState(data.state);
        notify('Cold email saved to Gmail Drafts!');
      } else {
        notify(data.error || 'Run local API server to push Gmail drafts.');
      }
    } catch {
      notify('Gmail draft sync requires the local API server (`npm run dev:api`).');
    }
  };

  const handleResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResumeName(file.name);
    setResumeText(await file.text());
    notify(`Loaded ${file.name}.`);
  };

  const handleSaveResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeText.trim()) return;
    setSavingResume(true);
    try {
      const res = await fetch('/api/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: resumeName || 'resume.txt',
          fullName,
          targetRole,
          rawText: resumeText,
        }),
      });
      if (res.ok) {
        setState(await res.json());
        notify('Resume profile saved.');
      } else {
        notify('Could not reach local API server.');
      }
    } catch {
      notify('Resume editing requires the local API server (`npm run dev:api`).');
    } finally {
      setSavingResume(false);
    }
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newJob),
      });
      if (res.ok) {
        const data = await res.json();
        setState(data.state);
        notify('Job added & tailored.');
      }
    } catch {
      const now = new Date().toISOString();
      const localJob: TrackedJob = {
        id: `job_${Date.now()}`,
        title: newJob.title,
        company: newJob.company,
        location: newJob.location || 'Remote',
        postedAgo: 'Just now',
        postedAt: now,
        linkedinUrl: newJob.linkedinUrl || 'https://www.linkedin.com/jobs/',
        easyApply: false,
        description: newJob.description,
        status: 'pending_approval',
        alignment: {
          matchScore: 78,
          alignedSkills: state?.resume?.skills.slice(0, 4) ?? [],
          missingKeywords: [],
          tailoredSummary: `Tailored for ${newJob.title} at ${newJob.company}.`,
          tailoredBullets: [],
          approvalStatus: 'pending',
        },
        coldEmail: {
          to: newJob.hiringManagerEmail,
          hiringManagerName: newJob.hiringManagerName || 'Hiring Team',
          hiringManagerTitle: 'Hiring Manager',
          emailSource: 'Manual entry',
          subject: `${newJob.title} at ${newJob.company}`,
          body: `Hi ${newJob.hiringManagerName || 'Team'},\n\nI'm reaching out regarding the ${newJob.title} role at ${newJob.company}.`,
          approvalStatus: 'pending',
        },
        notes: '',
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) =>
        prev ? { ...prev, jobs: [localJob, ...prev.jobs] } : prev
      );
      notify('Job added to board.');
    }
    setShowAddJob(false);
    setNewJob({
      title: '',
      company: '',
      location: '',
      linkedinUrl: '',
      hiringManagerName: '',
      hiringManagerEmail: '',
      description: '',
    });
  };

  const handleToggleAutomation = async () => {
    if (!state) return;
    const nextEnabled = !state.integrations.automation.enabled;
    setState((prev) =>
      prev
        ? {
            ...prev,
            integrations: {
              ...prev.integrations,
              automation: { ...prev.integrations.automation, enabled: nextEnabled },
            },
          }
        : prev
    );
    notify(nextEnabled ? 'Daily 9:00 AM automation active.' : 'Automation paused.');
    try {
      await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ automation: { enabled: nextEnabled } }),
      });
    } catch {
      // ignore in static mode
    }
  };

  const stats = useMemo(() => {
    const jobs = state?.jobs ?? [];
    const applied = jobs.filter((j) =>
      ['applied', 'hr_action', 'interviewing', 'offer', 'rejected'].includes(j.status)
    ).length;
    const hrAction = jobs.filter((j) => j.status === 'hr_action').length;
    const interviewing = jobs.filter((j) =>
      ['interviewing', 'offer'].includes(j.status)
    ).length;
    const rejected = jobs.filter((j) => j.status === 'rejected').length;
    const pending = jobs.filter((j) =>
      ['discovered', 'pending_approval', 'approved'].includes(j.status)
    ).length;
    return {
      total: jobs.length,
      applied,
      hrAction,
      interviewing,
      rejected,
      pending,
      drafts: jobs.filter((j) => Boolean(j.coldEmail.gmailDraftId)).length,
      rate: applied > 0 ? Math.round((interviewing / applied) * 100) : 0,
    };
  }, [state]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (state?.jobs ?? []).filter(
      (j) =>
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q)
    );
  }, [state, searchQuery]);

  const selectedJob = useMemo(
    () => (state?.jobs ?? []).find((j) => j.id === selectedJobId) ?? null,
    [state, selectedJobId]
  );

  const normalizeColumnStatus = (s: JobStatus): JobStatus => {
    if (s === 'discovered' || s === 'approved') return 'pending_approval';
    return s;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian text-ivory flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-gold mr-2" />
        <span className="text-sm text-sand">Loading CareerPilot Kanban...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian text-ivory flex flex-col md:flex-row">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-surface2 border border-gold/40 text-ivory px-4 py-2.5 rounded-xl shadow-2xl text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-gold shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Compact Left Sidebar */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-carbon bg-surface flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-gold" />
            </div>
            <div>
              <h1 className="font-display font-bold text-base leading-tight">
                Career<span className="gold-text">Pilot</span>
              </h1>
              <p className="text-[11px] text-sand">Job Kanban &amp; Bot</p>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto">
            {[
              { id: 'kanban' as NavId, label: 'Kanban Board', icon: LayoutGrid, count: stats.total },
              { id: 'queue' as NavId, label: '9AM Approval', icon: Mail, count: stats.pending },
              { id: 'resume' as NavId, label: 'Resume Profile', icon: FileText },
              { id: 'automation' as NavId, label: 'Bot & Schedule', icon: CalendarClock },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-gold/15 text-gold border border-gold/30'
                      : 'text-sand hover:text-ivory hover:bg-surface2 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-md bg-obsidian text-[11px] font-mono">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Integrations */}
        <div className="hidden md:block p-4 border-t border-carbon space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between text-emerald">
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> Gmail Connected
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald" />
          </div>
          <div className="flex items-center justify-between text-sky-300">
            <span className="flex items-center gap-1.5">
              <Linkedin className="w-3.5 h-3.5" /> LinkedIn Active
            </span>
            <span className="w-2 h-2 rounded-full bg-sky-400" />
          </div>
          <button
            onClick={handleToggleAutomation}
            className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian border border-carbon flex items-center justify-between hover:border-gold/40 cursor-pointer"
          >
            <span className="text-sand">9:00 AM IST Cron</span>
            <span className={state?.integrations.automation.enabled ? 'text-gold font-semibold' : 'text-zinc-500'}>
              {state?.integrations.automation.enabled ? 'Active' : 'Paused'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="border-b border-carbon bg-surface/60 backdrop-blur px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-sand absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter roles, companies, locations..."
              className="w-full bg-obsidian border border-carbon rounded-xl pl-9 pr-3 py-1.5 text-xs text-ivory placeholder:text-sand/60"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLogs((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface2 border border-carbon text-xs text-ivory hover:border-gold/40 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-emerald" />
              Bot: {(state?.bot?.status || 'idle').replace(/_/g, ' ')}
            </button>
            <button
              onClick={() => setShowAddJob(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold text-black text-xs font-semibold hover:bg-gold-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Job
            </button>
          </div>
        </header>

        <main className="p-5 space-y-5 flex-1 overflow-x-hidden">
          {/* Funnel Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Jobs Applied', val: stats.applied, color: 'text-emerald' },
              { label: 'HR Took Action', val: stats.hrAction, color: 'text-cyan-300' },
              { label: 'Interviews', val: `${stats.interviewing} (${stats.rate}%)`, color: 'text-violet-300' },
              { label: 'Rejected', val: stats.rejected, color: 'text-rose-300' },
              { label: 'Pending 9AM', val: stats.pending, color: 'text-amber-300' },
              { label: 'Gmail Drafts', val: stats.drafts, color: 'text-sky-300' },
            ].map((m) => (
              <div
                key={m.label}
                className="bg-surface border border-carbon rounded-xl px-3.5 py-2.5"
              >
                <p className="text-[11px] text-sand">{m.label}</p>
                <p className={`text-lg font-display font-bold mt-0.5 ${m.color}`}>
                  {m.val}
                </p>
              </div>
            ))}
          </div>

          {/* Expandable Live Bot Monitor */}
          {(showLogs || state?.bot?.currentJobTitle) && (
            <div className="bg-surface border border-carbon rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ivory flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state?.bot?.status === 'applying'
                        ? 'bg-emerald animate-pulse'
                        : 'bg-gold'
                    }`}
                  />
                  Live Bot Activity
                </span>
                <button
                  onClick={() => setShowLogs((v) => !v)}
                  className="text-sand hover:text-ivory cursor-pointer"
                >
                  {showLogs ? 'Hide Logs' : 'Show Logs'}
                </button>
              </div>
              {state?.bot?.currentJobTitle ? (
                <p className="text-xs text-amber-300">
                  Working on: <strong>{state.bot.currentJobTitle}</strong> ({state.bot.currentCompany}) — {state.bot.currentStep}
                </p>
              ) : (
                <p className="text-xs text-sand">
                  Bot idle — latest action:{' '}
                  <span className="text-ivory">
                    {state?.bot?.logs?.[0]?.action || 'Ready for next 9:00 AM IST scan'}
                  </span>
                </p>
              )}
              {showLogs && state?.bot?.logs && (
                <div className="space-y-1 pt-1 max-h-36 overflow-y-auto">
                  {state.bot.logs.map((log) => (
                    <div
                      key={log.id}
                      className="text-[11px] flex justify-between gap-2 bg-obsidian px-2.5 py-1.5 rounded-lg border border-carbon/70"
                    >
                      <span>
                        <strong className="text-ivory">{log.action}</strong>{' '}
                        {log.company ? <span className="text-gold">({log.company})</span> : null}{' '}
                        — <span className="text-sand">{log.detail}</span>
                      </span>
                      <span className="text-sand shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 1: KANBAN BOARD */}
          {activeNav === 'kanban' && (
            <div className="overflow-x-auto pb-4">
              <div className="grid grid-cols-6 gap-3 min-w-[1140px]">
                {KANBAN_COLUMNS.map((col) => {
                  const colJobs = filteredJobs.filter(
                    (j) => normalizeColumnStatus(j.status) === col.id
                  );
                  const isOver = dragOverCol === col.id;
                  return (
                    <div
                      key={col.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCol(col.id);
                      }}
                      onDragLeave={() => setDragOverCol(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCol(null);
                        if (draggedJobId) {
                          handlePatchJob(
                            draggedJobId,
                            { status: col.id },
                            `Moved to ${col.title}`
                          );
                          setDraggedJobId(null);
                        }
                      }}
                      className={`bg-surface/70 border border-carbon border-t-2 ${col.accent} rounded-xl p-2.5 min-h-[440px] flex flex-col gap-2.5 transition ${
                        isOver ? 'ring-2 ring-gold/60 bg-surface2' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between px-1 py-0.5">
                        <span className="text-xs font-display font-bold text-ivory">
                          {col.title}
                        </span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${col.badge}`}>
                          {colJobs.length}
                        </span>
                      </div>

                      <div className="space-y-2 flex-1">
                        {colJobs.length === 0 ? (
                          <div className="border border-dashed border-carbon rounded-lg p-4 text-center text-[11px] text-sand/60">
                            Drop card here
                          </div>
                        ) : (
                          colJobs.map((job) => (
                            <div
                              key={job.id}
                              draggable
                              onDragStart={() => setDraggedJobId(job.id)}
                              onDragEnd={() => {
                                setDraggedJobId(null);
                                setDragOverCol(null);
                              }}
                              onClick={() => setSelectedJobId(job.id)}
                              className="bg-obsidian border border-carbon hover:border-gold/50 rounded-xl p-3 space-y-2 cursor-pointer transition group"
                            >
                              <div className="flex items-start justify-between gap-1">
                                <p className="text-xs font-semibold text-ivory leading-snug group-hover:text-gold">
                                  {job.title}
                                </p>
                                <GripVertical className="w-3.5 h-3.5 text-sand/40 shrink-0 mt-0.5" />
                              </div>
                              <p className="text-[11px] text-sand truncate">
                                {job.company} • {job.location}
                              </p>
                              <div className="flex items-center justify-between text-[10px] pt-1">
                                <span className="font-mono px-1.5 py-0.5 rounded bg-surface2 text-gold">
                                  {job.alignment.matchScore}% match
                                </span>
                                {job.coldEmail.gmailDraftId ? (
                                  <span className="text-emerald flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> Draft
                                  </span>
                                ) : (
                                  <span className="text-sand">{job.postedAgo}</span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: 9AM APPROVAL QUEUE */}
          {activeNav === 'queue' && (
            <div className="space-y-4">
              <h2 className="text-base font-display font-bold">
                9:00 AM Morning Approval Queue ({stats.pending})
              </h2>
              {filteredJobs.filter((j) =>
                ['discovered', 'pending_approval', 'approved'].includes(j.status)
              ).length === 0 ? (
                <div className="bg-surface border border-carbon rounded-xl p-8 text-center text-sm text-sand">
                  All caught up! No pending approvals right now.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {filteredJobs
                    .filter((j) =>
                      ['discovered', 'pending_approval', 'approved'].includes(j.status)
                    )
                    .map((job) => (
                      <div
                        key={job.id}
                        className="bg-surface border border-carbon rounded-xl p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold">{job.title}</h3>
                            <p className="text-xs text-sand">
                              {job.company} • {job.location}
                            </p>
                          </div>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-gold/15 text-gold">
                            {job.alignment.matchScore}%
                          </span>
                        </div>
                        <p className="text-xs text-ivory/85">
                          {job.alignment.tailoredSummary}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => setSelectedJobId(job.id)}
                            className="px-3 py-1.5 rounded-lg bg-gold text-black text-xs font-semibold cursor-pointer"
                          >
                            Review &amp; Edit Draft
                          </button>
                          <button
                            onClick={() =>
                              handlePatchJob(
                                job.id,
                                { status: 'applied' },
                                'Marked as Applied'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald/15 border border-emerald/30 text-emerald text-xs cursor-pointer"
                          >
                            Mark Applied
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: RESUME */}
          {activeNav === 'resume' && (
            <form
              onSubmit={handleSaveResume}
              className="bg-surface border border-carbon rounded-xl p-5 max-w-3xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-display font-bold">Master Resume</h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-carbon text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-gold" />
                  Upload .txt/.md
                  <input
                    type="file"
                    accept=".txt,.md"
                    onChange={handleResumeFile}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="bg-obsidian border border-carbon rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Target Role"
                  className="bg-obsidian border border-carbon rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={10}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="w-full bg-obsidian border border-carbon rounded-lg p-3 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={savingResume}
                className="px-4 py-2 rounded-lg bg-gold text-black text-xs font-semibold cursor-pointer"
              >
                {savingResume ? 'Saving...' : 'Save Resume Profile'}
              </button>
            </form>
          )}

          {/* VIEW 4: AUTOMATION */}
          {activeNav === 'automation' && (
            <div className="bg-surface border border-carbon rounded-xl p-5 max-w-2xl space-y-3 text-xs text-sand">
              <h2 className="text-base font-display font-bold text-ivory">
                Open-Source Cloud Automation (9:00 AM IST)
              </h2>
              <p>
                Runs daily via GitHub Actions (<code className="text-gold">scripts/daily_job_runner.py</code>) even when your laptop is off—scanning 24h jobs, aligning your resume, and preparing Gmail drafts until you mark an <strong className="text-gold">Offer</strong>.
              </p>
              <div className="p-3 rounded-lg bg-obsidian border border-carbon text-ivory">
                Gmail: {state?.integrations.gmail.email} • Schedule: {state?.integrations.automation.dailyTime} {state?.integrations.automation.timezone}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Slide-over Job Detail Drawer */}
      {selectedJob && (
        <JobDrawer
          job={selectedJob}
          onClose={() => setSelectedJobId(null)}
          onPatch={handlePatchJob}
          onDelete={handleDeleteJob}
          onSaveGmailDraft={handleSaveGmailDraft}
        />
      )}

      {/* Add Job Modal */}
      {showAddJob && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddJob}
            className="bg-surface border border-carbon rounded-2xl max-w-lg w-full p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold">Add Job to Board</h3>
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="text-sand hover:text-ivory cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              <input
                required
                placeholder="Job Title *"
                value={newJob.title}
                onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Company *"
                value={newJob.company}
                onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
              <input
                placeholder="Location"
                value={newJob.location}
                onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
              <input
                placeholder="LinkedIn URL"
                value={newJob.linkedinUrl}
                onChange={(e) => setNewJob({ ...newJob, linkedinUrl: e.target.value })}
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
              <input
                placeholder="Hiring Manager Name"
                value={newJob.hiringManagerName}
                onChange={(e) =>
                  setNewJob({ ...newJob, hiringManagerName: e.target.value })
                }
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
              <input
                placeholder="Hiring Manager Email"
                value={newJob.hiringManagerEmail}
                onChange={(e) =>
                  setNewJob({ ...newJob, hiringManagerEmail: e.target.value })
                }
                className="bg-obsidian border border-carbon rounded-lg px-3 py-2"
              />
            </div>
            <textarea
              rows={4}
              required
              placeholder="Job Description *"
              value={newJob.description}
              onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
              className="w-full bg-obsidian border border-carbon rounded-lg p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="px-3 py-1.5 rounded-lg bg-carbon text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-gold text-black text-xs font-semibold cursor-pointer"
              >
                Add to Board
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function JobDrawer({
  job,
  onClose,
  onPatch,
  onDelete,
  onSaveGmailDraft,
}: {
  job: TrackedJob;
  onClose: () => void;
  onPatch: (id: string, patch: Record<string, unknown>, message?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSaveGmailDraft: (id: string) => Promise<void>;
}) {
  const [to, setTo] = useState(job.coldEmail.to);
  const [subject, setSubject] = useState(job.coldEmail.subject);
  const [body, setBody] = useState(job.coldEmail.body);

  useEffect(() => {
    setTo(job.coldEmail.to);
    setSubject(job.coldEmail.subject);
    setBody(job.coldEmail.body);
  }, [job]);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-lg bg-surface border-l border-carbon h-full overflow-y-auto p-5 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-carbon pb-4">
          <div>
            <h3 className="text-base font-display font-bold">{job.title}</h3>
            <p className="text-xs text-sand mt-0.5">
              {job.company} • {job.location} • {job.postedAgo}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-carbon text-sand hover:text-ivory cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={job.status}
            onChange={(e) =>
              onPatch(job.id, { status: e.target.value }, 'Stage updated')
            }
            className="bg-obsidian border border-carbon rounded-lg px-3 py-1.5 text-xs text-ivory"
          >
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <a
            href={job.linkedinUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            LinkedIn Post
          </a>
          <button
            onClick={() => onDelete(job.id)}
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-rose-300 text-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        {/* Resume Alignment */}
        <div className="bg-obsidian border border-carbon rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-gold" />
              Resume Alignment ({job.alignment.matchScore}%)
            </span>
            <button
              onClick={() =>
                onPatch(
                  job.id,
                  { alignment: { approvalStatus: 'approved' } },
                  'Resume alignment approved'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald/15 text-emerald cursor-pointer"
            >
              <Check className="w-3 h-3" />
              {job.alignment.approvalStatus === 'approved' ? 'Approved' : 'Approve'}
            </button>
          </div>
          {job.alignment.missingKeywords.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {job.alignment.missingKeywords.map((kw) => (
                <span
                  key={kw}
                  className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300"
                >
                  Gap: {kw}
                </span>
              ))}
            </div>
          )}
          <p className="text-xs text-ivory/90 leading-relaxed">
            {job.alignment.tailoredSummary}
          </p>
          <ul className="space-y-1 text-xs text-sand list-disc list-inside">
            {job.alignment.tailoredBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </div>

        {/* Cold Email */}
        <div className="bg-obsidian border border-carbon rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-gold" />
              Cold Email ({job.coldEmail.hiringManagerName})
            </span>
            {job.coldEmail.gmailDraftId && (
              <span className="text-emerald flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> In Gmail
              </span>
            )}
          </div>
          <input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="Hiring manager email"
            className="w-full bg-surface border border-carbon rounded-lg px-2.5 py-1.5 text-xs"
          />
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full bg-surface border border-carbon rounded-lg px-2.5 py-1.5 text-xs"
          />
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full bg-surface border border-carbon rounded-lg p-2.5 text-xs leading-relaxed"
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                onPatch(
                  job.id,
                  { coldEmail: { to, subject, body, approvalStatus: 'approved' } },
                  'Cold email approved'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-emerald/15 border border-emerald/30 text-emerald text-xs cursor-pointer"
            >
              Approve Email
            </button>
            <button
              onClick={async () => {
                await onPatch(job.id, { coldEmail: { to, subject, body } });
                await onSaveGmailDraft(job.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold text-black text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Save to Gmail Drafts
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
