import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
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

type TabId = 'overview' | 'queue' | 'resume' | 'automation';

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

const STATUS_BADGES: Record<JobStatus, string> = {
  discovered: 'bg-slate-100 text-slate-700 border-slate-200',
  pending_approval: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-blue-50 text-blue-700 border-blue-200',
  applied: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  hr_action: 'bg-teal-50 text-teal-700 border-teal-200',
  interviewing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  offer: 'bg-green-100 text-green-800 border-green-300',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function App() {
  const [state, setState] = useState<TrackerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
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
      notify('Job added.');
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
    return (state?.jobs ?? []).filter((j) => {
      const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
      const matchesQuery =
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [state, statusFilter, searchQuery]);

  const selectedJob = useMemo(
    () => (state?.jobs ?? []).find((j) => j.id === selectedJobId) ?? null,
    [state, selectedJobId]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center">
        <RefreshCw className="w-5 h-5 animate-spin text-blue-600 mr-2" />
        <span className="text-sm text-slate-600">Loading CareerPilot...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Clean Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-display font-bold text-base text-slate-900 leading-tight">
                CareerPilot
              </h1>
              <p className="text-xs text-slate-500">
                Job Application Tracker &amp; 24/7 Assistant
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Mail className="w-3.5 h-3.5" />
              Gmail Connected
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
              <Linkedin className="w-3.5 h-3.5" />
              LinkedIn Active
            </span>
            <button
              onClick={handleToggleAutomation}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border cursor-pointer ${
                state?.integrations.automation.enabled
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              24/7 Bot: {state?.integrations.automation.enabled ? 'On' : 'Paused'}
            </button>
          </div>
        </div>

        {/* Normal Horizontal Tabs */}
        <div className="max-w-6xl mx-auto px-5 flex gap-6 border-t border-slate-100 overflow-x-auto">
          {[
            { id: 'overview' as TabId, label: `Overview & Applications (${stats.total})` },
            { id: 'queue' as TabId, label: `9:00 AM Approval Queue (${stats.pending})` },
            { id: 'resume' as TabId, label: 'Resume & Skills' },
            { id: 'automation' as TabId, label: '24/7 Automation' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 text-xs font-medium border-b-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-6 space-y-6">
        {/* Clean 4-Card Funnel Summary */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Jobs Applied</p>
            <p className="text-2xl font-display font-bold text-slate-900 mt-1">
              {stats.applied}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {stats.pending} pending approval
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">HR Took Action</p>
            <p className="text-2xl font-display font-bold text-teal-700 mt-1">
              {stats.hrAction}
            </p>
            <p className="text-xs text-slate-400 mt-1">Viewed or shortlisted</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Converted to Interview</p>
            <p className="text-2xl font-display font-bold text-blue-600 mt-1">
              {stats.interviewing}
            </p>
            <p className="text-xs text-slate-400 mt-1">{stats.rate}% conversion rate</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Rejected</p>
            <p className="text-2xl font-display font-bold text-rose-600 mt-1">
              {stats.rejected}
            </p>
            <p className="text-xs text-slate-400 mt-1">{stats.drafts} Gmail drafts ready</p>
          </div>
        </section>

        {/* Bot Status Bar */}
        <section className="bg-white border border-slate-200 rounded-xl px-4 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-slate-800">
                Bot Status:{' '}
                <span className="capitalize font-normal text-slate-600">
                  {(state?.bot?.status || 'idle').replace(/_/g, ' ')}
                </span>
              </span>
              {state?.bot?.currentJobTitle ? (
                <span className="text-blue-700">
                  • Applying to {state.bot.currentJobTitle} ({state.bot.currentCompany})
                </span>
              ) : (
                <span className="text-slate-500">
                  • Latest: {state?.bot?.logs?.[0]?.action || 'Hourly 24/7 cloud scan active'}
                </span>
              )}
            </div>
            <button
              onClick={() => setShowLogs((v) => !v)}
              className="text-blue-600 hover:underline font-medium cursor-pointer"
            >
              {showLogs ? 'Hide Activity Log' : 'View Activity Log'}
            </button>
          </div>

          {showLogs && state?.bot?.logs && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5 max-h-40 overflow-y-auto">
              {state.bot.logs.map((log) => (
                <div
                  key={log.id}
                  className="text-xs flex justify-between gap-3 bg-slate-50 px-3 py-1.5 rounded-lg"
                >
                  <span>
                    <strong className="text-slate-800">{log.action}</strong>
                    {log.company ? ` (${log.company})` : ''} —{' '}
                    <span className="text-slate-500">{log.detail}</span>
                  </span>
                  <span className="text-slate-400 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* TAB 1: OVERVIEW & TABLE */}
        {activeTab === 'overview' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search role, company, location..."
                    className="bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs w-64"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as JobStatus | 'all')}
                  className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  {Object.entries(STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => setShowAddJob(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Job
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Role &amp; Company</th>
                      <th className="px-4 py-3 font-semibold">Posted</th>
                      <th className="px-4 py-3 font-semibold">Match</th>
                      <th className="px-4 py-3 font-semibold">Hiring Manager</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredJobs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          No matching jobs found.
                        </td>
                      </tr>
                    ) : (
                      filteredJobs.map((job) => (
                        <tr key={job.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3">
                            <button
                              onClick={() => setSelectedJobId(job.id)}
                              className="font-semibold text-slate-900 hover:text-blue-600 text-left cursor-pointer"
                            >
                              {job.title}
                            </button>
                            <div className="text-slate-500 mt-0.5">
                              {job.company} • {job.location}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-500">{job.postedAgo}</td>
                          <td className="px-4 py-3">
                            <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {job.alignment.matchScore}%
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-slate-800">{job.coldEmail.hiringManagerName}</div>
                            <div className="text-slate-400">
                              {job.coldEmail.to || 'Email not listed'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={job.status}
                              onChange={(e) =>
                                handlePatchJob(
                                  job.id,
                                  { status: e.target.value },
                                  `Updated to ${STATUS_LABELS[e.target.value as JobStatus]}`
                                )
                              }
                              className={`px-2.5 py-1 rounded-md border font-medium ${STATUS_BADGES[job.status]}`}
                            >
                              {Object.entries(STATUS_LABELS).map(([k, label]) => (
                                <option key={k} value={k}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() => setSelectedJobId(job.id)}
                                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                              >
                                Review
                              </button>
                              <a
                                href={job.linkedinUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
                                title="Open LinkedIn"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <button
                                onClick={() => handleDeleteJob(job.id)}
                                className="p-1.5 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: 9AM APPROVAL QUEUE */}
        {activeTab === 'queue' && (
          <section className="grid md:grid-cols-2 gap-4">
            {filteredJobs.filter((j) =>
              ['discovered', 'pending_approval', 'approved'].includes(j.status)
            ).length === 0 ? (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                No jobs pending approval right now.
              </div>
            ) : (
              filteredJobs
                .filter((j) =>
                  ['discovered', 'pending_approval', 'approved'].includes(j.status)
                )
                .map((job) => (
                  <div
                    key={job.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{job.title}</h3>
                        <p className="text-xs text-slate-500">
                          {job.company} • {job.location}
                        </p>
                      </div>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        {job.alignment.matchScore}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {job.alignment.tailoredSummary}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => setSelectedJobId(job.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
                      >
                        Review Resume &amp; Email
                      </button>
                      <button
                        onClick={() =>
                          handlePatchJob(job.id, { status: 'applied' }, 'Marked Applied')
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium cursor-pointer"
                      >
                        Mark Applied
                      </button>
                    </div>
                  </div>
                ))
            )}
          </section>
        )}

        {/* TAB 3: RESUME */}
        {activeTab === 'resume' && (
          <form
            onSubmit={handleSaveResume}
            className="bg-white border border-slate-200 rounded-xl p-5 max-w-3xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-slate-900">
                Master Resume Profile
              </h2>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-200">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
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
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
            >
              {savingResume ? 'Saving...' : 'Save Resume Profile'}
            </button>
          </form>
        )}

        {/* TAB 4: AUTOMATION */}
        {activeTab === 'automation' && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 max-w-2xl space-y-3 text-xs text-slate-600">
            <h2 className="text-base font-display font-bold text-slate-900">
              24/7 Cloud Automation
            </h2>
            <p>
              Runs every hour in GitHub Actions (<code className="text-blue-600 font-mono">scripts/daily_job_runner.py</code>) even when your laptop is off—scanning 24h jobs, aligning your resume, and preparing Gmail drafts until you mark an <strong className="text-slate-900">Offer</strong>.
            </p>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
              Gmail: {state?.integrations.gmail.email} • Schedule: {state?.integrations.automation.dailyTime} ({state?.integrations.automation.timezone})
            </div>
          </div>
        )}
      </main>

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
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900">Add Job</h3>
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
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
              >
                Add Job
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
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium"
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
              <FileText className="w-3.5 h-3.5 text-blue-600" />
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
              <Mail className="w-3.5 h-3.5 text-blue-600" />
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700"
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
