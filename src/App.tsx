import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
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
  dot: string;
  badge: string;
}[] = [
  {
    id: 'pending_approval',
    title: 'Pending 9AM',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'applied',
    title: 'Applied',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'hr_action',
    title: 'HR Took Action',
    dot: 'bg-cyan-500',
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  {
    id: 'interviewing',
    title: 'Interview',
    dot: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'offer',
    title: 'Offer',
    dot: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'rejected',
    title: 'Rejected',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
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

  const [resumeName, setResumeName] = useState('');
  const [fullName, setFullName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [savingResume, setSavingResume] = useState(false);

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
          setState((await fallback.json()) as TrackerState);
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
      // static mode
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
      // static mode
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
    notify(nextEnabled ? '24/7 Cloud automation active.' : 'Automation paused.');
    try {
      await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ automation: { enabled: nextEnabled } }),
      });
    } catch {
      // static mode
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
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-indigo-600 mr-2" />
        <span className="text-sm text-slate-600">Loading CareerPilot...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Clean Light Left Sidebar */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-white flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-display font-bold text-base text-slate-900 leading-tight">
                CareerPilot
              </h1>
              <p className="text-[11px] text-slate-500">Application Kanban</p>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto">
            {[
              { id: 'kanban' as NavId, label: 'Kanban Board', icon: LayoutGrid, count: stats.total },
              { id: 'queue' as NavId, label: '9AM Approval', icon: Mail, count: stats.pending },
              { id: 'resume' as NavId, label: 'Resume Profile', icon: FileText },
              { id: 'automation' as NavId, label: '24/7 Cloud Bot', icon: CalendarClock },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono ${
                        active ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="hidden md:block p-4 border-t border-slate-200 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="flex items-center gap-1.5 font-medium">
              <Mail className="w-3.5 h-3.5" /> Gmail Connected
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="flex items-center justify-between text-sky-700">
            <span className="flex items-center gap-1.5 font-medium">
              <Linkedin className="w-3.5 h-3.5" /> LinkedIn Active
            </span>
            <span className="w-2 h-2 rounded-full bg-sky-500" />
          </div>
          <button
            onClick={handleToggleAutomation}
            className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between hover:border-indigo-300 cursor-pointer"
          >
            <span className="text-slate-600">24/7 Cloud Cron</span>
            <span className={state?.integrations.automation.enabled ? 'text-indigo-600 font-semibold' : 'text-slate-400'}>
              {state?.integrations.automation.enabled ? 'Active' : 'Paused'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="border-b border-slate-200 bg-white/90 backdrop-blur px-5 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles, companies, locations..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLogs((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-600" />
              Bot: {(state?.bot?.status || 'idle').replace(/_/g, ' ')}
            </button>
            <button
              onClick={() => setShowAddJob(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer shadow-xs"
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
              { label: 'Jobs Applied', val: stats.applied, color: 'text-emerald-600' },
              { label: 'HR Took Action', val: stats.hrAction, color: 'text-cyan-600' },
              { label: 'Interviews', val: `${stats.interviewing} (${stats.rate}%)`, color: 'text-violet-600' },
              { label: 'Rejected', val: stats.rejected, color: 'text-rose-600' },
              { label: 'Pending 9AM', val: stats.pending, color: 'text-amber-600' },
              { label: 'Gmail Drafts', val: stats.drafts, color: 'text-indigo-600' },
            ].map((m) => (
              <div
                key={m.label}
                className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 shadow-2xs"
              >
                <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                <p className={`text-lg font-display font-bold mt-0.5 ${m.color}`}>
                  {m.val}
                </p>
              </div>
            ))}
          </div>

          {/* Expandable Live Bot Monitor */}
          {(showLogs || state?.bot?.currentJobTitle) && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state?.bot?.status === 'applying'
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-indigo-500'
                    }`}
                  />
                  Live Bot Activity
                </span>
                <button
                  onClick={() => setShowLogs((v) => !v)}
                  className="text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showLogs ? 'Hide Logs' : 'Show Logs'}
                </button>
              </div>
              {state?.bot?.currentJobTitle ? (
                <p className="text-xs text-amber-700">
                  Working on: <strong>{state.bot.currentJobTitle}</strong> ({state.bot.currentCompany}) — {state.bot.currentStep}
                </p>
              ) : (
                <p className="text-xs text-slate-600">
                  Latest action:{' '}
                  <span className="font-medium text-slate-900">
                    {state?.bot?.logs?.[0]?.action || 'Hourly 24/7 cloud scan active'}
                  </span>
                </p>
              )}
              {showLogs && state?.bot?.logs && (
                <div className="space-y-1.5 pt-1 max-h-36 overflow-y-auto">
                  {state.bot.logs.map((log) => (
                    <div
                      key={log.id}
                      className="text-[11px] flex justify-between gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200"
                    >
                      <span>
                        <strong className="text-slate-900">{log.action}</strong>{' '}
                        {log.company ? <span className="text-indigo-600">({log.company})</span> : null}{' '}
                        — <span className="text-slate-600">{log.detail}</span>
                      </span>
                      <span className="text-slate-400 shrink-0">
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
                      className={`bg-slate-100/80 border border-slate-200 rounded-xl p-2.5 min-h-[460px] flex flex-col gap-2.5 transition ${
                        isOver ? 'ring-2 ring-indigo-500 bg-indigo-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between px-1 py-0.5">
                        <span className="text-xs font-display font-bold text-slate-800 flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                          {col.title}
                        </span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border font-mono ${col.badge}`}>
                          {colJobs.length}
                        </span>
                      </div>

                      <div className="space-y-2 flex-1">
                        {colJobs.length === 0 ? (
                          <div className="border border-dashed border-slate-300 rounded-lg p-4 text-center text-[11px] text-slate-400">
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
                              className="bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-sm rounded-xl p-3 space-y-2 cursor-pointer transition group"
                            >
                              <div className="flex items-start justify-between gap-1">
                                <p className="text-xs font-semibold text-slate-900 leading-snug group-hover:text-indigo-700">
                                  {job.title}
                                </p>
                                <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                {job.company} • {job.location}
                              </p>
                              <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-100">
                                <span className="font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                                  {job.alignment.matchScore}% match
                                </span>
                                {job.coldEmail.gmailDraftId ? (
                                  <span className="text-emerald-600 font-medium flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> Draft
                                  </span>
                                ) : (
                                  <span className="text-slate-400">{job.postedAgo}</span>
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
              <h2 className="text-base font-display font-bold text-slate-900">
                9:00 AM Morning Approval Queue ({stats.pending})
              </h2>
              {filteredJobs.filter((j) =>
                ['discovered', 'pending_approval', 'approved'].includes(j.status)
              ).length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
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
                        className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{job.title}</h3>
                            <p className="text-xs text-slate-500">
                              {job.company} • {job.location}
                            </p>
                          </div>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            {job.alignment.matchScore}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {job.alignment.tailoredSummary}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => setSelectedJobId(job.id)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer hover:bg-indigo-700"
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
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium cursor-pointer"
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
              className="bg-white border border-slate-200 rounded-xl p-5 max-w-3xl space-y-4 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-display font-bold text-slate-900">Master Resume</h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-200">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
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
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Target Role"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={10}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={savingResume}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer hover:bg-indigo-700"
              >
                {savingResume ? 'Saving...' : 'Save Resume Profile'}
              </button>
            </form>
          )}

          {/* VIEW 4: AUTOMATION */}
          {activeNav === 'automation' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 max-w-2xl space-y-3 text-xs text-slate-600 shadow-2xs">
              <h2 className="text-base font-display font-bold text-slate-900">
                24/7 Open-Source Cloud Automation
              </h2>
              <p>
                Runs every hour via GitHub Actions (<code className="text-indigo-600 font-mono">scripts/daily_job_runner.py</code>) even when your laptop is off—scanning 24h jobs, aligning your resume, and preparing Gmail drafts until you mark an <strong className="text-indigo-700">Offer</strong>.
              </p>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
                Gmail: {state?.integrations.gmail.email} • Schedule: {state?.integrations.automation.dailyTime} ({state?.integrations.automation.timezone})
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddJob}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900">Add Job to Board</h3>
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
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
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Company *"
                value={newJob.company}
                onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                placeholder="Location"
                value={newJob.location}
                onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                placeholder="LinkedIn URL"
                value={newJob.linkedinUrl}
                onChange={(e) => setNewJob({ ...newJob, linkedinUrl: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                placeholder="Hiring Manager Name"
                value={newJob.hiringManagerName}
                onChange={(e) =>
                  setNewJob({ ...newJob, hiringManagerName: e.target.value })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
              <input
                placeholder="Hiring Manager Email"
                value={newJob.hiringManagerEmail}
                onChange={(e) =>
                  setNewJob({ ...newJob, hiringManagerEmail: e.target.value })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
              />
            </div>
            <textarea
              rows={4}
              required
              placeholder="Job Description *"
              value={newJob.description}
              onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer hover:bg-indigo-700"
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
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-lg bg-white border-l border-slate-200 h-full overflow-y-auto p-5 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-display font-bold text-slate-900">{job.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {job.company} • {job.location} • {job.postedAgo}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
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
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800"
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
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 text-xs font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            LinkedIn Post
          </a>
          <button
            onClick={() => onDelete(job.id)}
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-rose-600 text-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 cursor-pointer"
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
                  className="text-[10px] px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700"
                >
                  Gap: {kw}
                </span>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-700 leading-relaxed">
            {job.alignment.tailoredSummary}
          </p>
          <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside">
            {job.alignment.tailoredBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-600" />
              Cold Email ({job.coldEmail.hiringManagerName})
            </span>
            {job.coldEmail.gmailDraftId && (
              <span className="text-emerald-700 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> In Gmail
              </span>
            )}
          </div>
          <input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="Hiring manager email"
            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
          />
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
          />
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs leading-relaxed"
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
              className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium cursor-pointer"
            >
              Approve Email
            </button>
            <button
              onClick={async () => {
                await onPatch(job.id, { coldEmail: { to, subject, body } });
                await onSaveGmailDraft(job.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer hover:bg-indigo-700"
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
