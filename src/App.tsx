import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Linkedin,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  AlertCircle,
  CalendarClock,
  Check,
  X,
} from 'lucide-react';
import type { JobStatus, TrackedJob, TrackerState } from './types/tracker';

type TabId = 'queue' | 'pipeline' | 'resume' | 'automation';

const STATUS_LABELS: Record<JobStatus, string> = {
  discovered: 'Discovered (<24h)',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  applied: 'Applied',
  hr_action: 'HR Took Action',
  interviewing: 'Converted to Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

const STATUS_STYLES: Record<JobStatus, string> = {
  discovered: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  pending_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  approved: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  applied: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  hr_action: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  interviewing: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  offer: 'bg-gold/20 text-gold border-gold/40',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function App() {
  const [state, setState] = useState<TrackerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('queue');
  const [toast, setToast] = useState<string | null>(null);

  // Resume form
  const [resumeName, setResumeName] = useState('');
  const [fullName, setFullName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [savingResume, setSavingResume] = useState(false);

  // Pipeline filter & add modal
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddJob, setShowAddJob] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    company: '',
    location: '',
    linkedinUrl: '',
    hiringManagerName: '',
    hiringManagerTitle: 'Hiring Manager',
    hiringManagerEmail: '',
    description: '',
    easyApply: true,
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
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
      notify('Could not reach Tracker API on port 3001.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
    const timer = setInterval(fetchState, 3000);
    return () => clearInterval(timer);
  }, [fetchState]);

  const handleResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResumeName(file.name);
    const text = await file.text();
    setResumeText(text);
    notify(`Loaded ${file.name}. Click "Save Resume Profile" to extract skills.`);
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
      const data = (await res.json()) as TrackerState;
      setState(data);
      notify('Resume saved and skills extracted.');
    } finally {
      setSavingResume(false);
    }
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newJob),
    });
    const data = await res.json();
    setState(data.state);
    setShowAddJob(false);
    setNewJob({
      title: '',
      company: '',
      location: '',
      linkedinUrl: '',
      hiringManagerName: '',
      hiringManagerTitle: 'Hiring Manager',
      hiringManagerEmail: '',
      description: '',
      easyApply: true,
    });
    notify('Job added & tailored for 9:00 AM approval.');
  };

  const handlePatchJob = async (id: string, patch: Record<string, unknown>, message?: string) => {
    const res = await fetch(`/api/jobs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    setState(data.state);
    if (message) notify(message);
  };

  const handleTailorJob = async (id: string) => {
    const res = await fetch(`/api/jobs/${id}/tailor`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setState(data.state);
      notify('Resume alignment & cold email refreshed.');
    } else {
      notify(data.error || 'Upload a resume first.');
    }
  };

  const handleSaveGmailDraft = async (id: string) => {
    const res = await fetch(`/api/jobs/${id}/gmail-draft`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setState(data.state);
      notify('Cold email saved to Gmail Drafts!');
    } else {
      notify(data.error || 'Could not create Gmail draft.');
    }
  };

  const handleDeleteJob = async (id: string) => {
    const res = await fetch(`/api/jobs/${id}`, { method: 'DELETE' });
    const data = await res.json();
    setState(data);
    notify('Job removed.');
  };

  const handleToggleAutomation = async () => {
    if (!state) return;
    const res = await fetch('/api/integrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        automation: { enabled: !state.integrations.automation.enabled },
      }),
    });
    const data = await res.json();
    setState(data);
    notify(
      data.integrations.automation.enabled
        ? 'Daily 9:00 AM automation enabled.'
        : 'Daily automation paused.'
    );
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
    return {
      total: jobs.length,
      pending: jobs.filter(
        (j) =>
          j.status === 'pending_approval' ||
          j.alignment.approvalStatus === 'pending' ||
          j.coldEmail.approvalStatus === 'pending'
      ).length,
      drafts: jobs.filter((j) => Boolean(j.coldEmail.gmailDraftId)).length,
      applied,
      hrAction,
      interviewing,
      rejected,
      interviewRate: applied > 0 ? Math.round((interviewing / applied) * 100) : 0,
    };
  }, [state]);

  const pendingJobs = useMemo(
    () =>
      (state?.jobs ?? []).filter(
        (j) =>
          j.status === 'pending_approval' ||
          j.alignment.approvalStatus === 'pending' ||
          j.coldEmail.approvalStatus === 'pending'
      ),
    [state]
  );

  const filteredJobs = useMemo(() => {
    return (state?.jobs ?? []).filter((j) => {
      const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [state, statusFilter, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian text-ivory flex items-center justify-center">
        <div className="flex items-center gap-3 text-sand">
          <RefreshCw className="w-5 h-5 animate-spin text-gold" />
          <span>Loading CareerPilot Tracker...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-surface2 border border-gold/40 text-ivory px-4 py-3 rounded-xl shadow-2xl text-sm flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-gold shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-carbon bg-surface/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center">
              <Briefcase className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg tracking-tight">
                CareerPilot <span className="gold-text">Job Tracker</span>
              </h1>
              <p className="text-xs text-sand">
                24h LinkedIn Scan • Resume Alignment • 9:00 AM Cold Email Approval
              </p>
            </div>
          </div>

          {/* Integration Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald/10 border border-emerald/30 text-emerald">
              <Mail className="w-3.5 h-3.5" />
              Gmail: {state?.integrations.gmail.email}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
                state?.integrations.linkedin.connected
                  ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <Linkedin className="w-3.5 h-3.5" />
              LinkedIn:{' '}
              {state?.integrations.linkedin.connected
                ? 'Connected'
                : 'Sign in via Browser'}
            </span>
            <button
              onClick={handleToggleAutomation}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border cursor-pointer transition ${
                state?.integrations.automation.enabled
                  ? 'bg-gold/15 border-gold/40 text-gold'
                  : 'bg-carbon border-zinc-700 text-sand'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Daily {state?.integrations.automation.dailyTime} IST:{' '}
              {state?.integrations.automation.enabled ? 'Active' : 'Paused'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-6 flex gap-1 overflow-x-auto">
          {(
            [
              { id: 'queue', label: `9:00 AM Approval Queue (${pendingJobs.length})` },
              { id: 'pipeline', label: `All Applications (${stats.total})` },
              { id: 'resume', label: state?.resume ? 'Resume & Skills ✓' : 'Upload Resume !' },
              { id: 'automation', label: 'Daily Automation' },
            ] as { id: TabId; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-gold text-gold'
                  : 'border-transparent text-sand hover:text-ivory'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Application Funnel Dashboard */}
        <section className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">Jobs Applied</p>
              <p className="text-2xl font-display font-bold mt-1 text-emerald">
                {stats.applied}
              </p>
              <p className="text-[11px] text-sand mt-1">Submitted total</p>
            </div>
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">HR Took Action</p>
              <p className="text-2xl font-display font-bold mt-1 text-cyan-300">
                {stats.hrAction}
              </p>
              <p className="text-[11px] text-sand mt-1">Viewed / Shortlisted</p>
            </div>
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">Converted to Interview</p>
              <p className="text-2xl font-display font-bold mt-1 text-violet-300">
                {stats.interviewing}
              </p>
              <p className="text-[11px] text-sand mt-1">
                {stats.interviewRate}% conversion
              </p>
            </div>
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">Rejected</p>
              <p className="text-2xl font-display font-bold mt-1 text-rose-300">
                {stats.rejected}
              </p>
              <p className="text-[11px] text-sand mt-1">Closed applications</p>
            </div>
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">Pending 9 AM Approval</p>
              <p className="text-2xl font-display font-bold mt-1 text-amber-300">
                {stats.pending}
              </p>
              <p className="text-[11px] text-sand mt-1">Found in &lt;24h: {stats.total}</p>
            </div>
            <div className="bg-surface border border-carbon rounded-2xl p-4">
              <p className="text-xs text-sand">Gmail Drafts Ready</p>
              <p className="text-2xl font-display font-bold mt-1 text-sky-300">
                {stats.drafts}
              </p>
              <p className="text-[11px] text-sand mt-1">Cold emails queued</p>
            </div>
          </div>

          {/* Live Bot Status: What's Applying Now */}
          <div className="bg-surface border border-carbon rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    state?.bot?.status === 'applying' || state?.bot?.status === 'scanning'
                      ? 'bg-emerald animate-pulse'
                      : state?.bot?.status === 'waiting_user_input'
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-zinc-500'
                  }`}
                />
                <h2 className="text-sm font-display font-bold uppercase tracking-wider text-ivory">
                  Live Bot Monitor — What&apos;s Applying Now
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-carbon text-gold capitalize">
                  {(state?.bot?.status || 'idle').replace(/_/g, ' ')}
                </span>
              </div>
              {state?.bot?.updatedAt && (
                <span className="text-xs text-sand">
                  Updated {new Date(state.bot.updatedAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            {state?.bot?.currentJobTitle ? (
              <div className="bg-obsidian border border-carbon rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ivory">
                    {state.bot.currentJobTitle}{' '}
                    <span className="text-sand font-normal">
                      at {state.bot.currentCompany}
                    </span>
                  </p>
                  <p className="text-xs text-amber-300 mt-0.5">
                    Step: {state.bot.currentStep}
                    {state.bot.blockerMessage ? ` — ${state.bot.blockerMessage}` : ''}
                  </p>
                </div>
                {state.bot.currentUrl && (
                  <a
                    href={state.bot.currentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Job
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-sand">
                Bot is currently idle. Next automated 24h scan runs at 9:00 AM IST.
              </p>
            )}

            {state?.bot?.logs && state.bot.logs.length > 0 && (
              <div className="space-y-1.5 pt-1 max-h-36 overflow-y-auto">
                {state.bot.logs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="text-xs flex items-start justify-between gap-3 bg-obsidian/60 px-3 py-1.5 rounded-lg border border-carbon/60"
                  >
                    <div>
                      <span className="font-medium text-ivory">{log.action}</span>
                      {log.company ? (
                        <span className="text-gold"> ({log.company})</span>
                      ) : null}
                      <span className="text-sand"> — {log.detail}</span>
                    </div>
                    <span className="text-[11px] text-sand shrink-0">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Resume Warning Banner */}
        {!state?.resume && activeTab !== 'resume' && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-200">
                  No Resume Uploaded Yet
                </p>
                <p className="text-xs text-amber-200/80">
                  Upload or paste your resume so we can match 24h LinkedIn jobs and tailor your bullets + cold emails.
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('resume')}
              className="px-4 py-2 rounded-xl bg-gold text-black text-xs font-semibold hover:bg-gold-hover cursor-pointer"
            >
              Upload Resume Now
            </button>
          </div>
        )}

        {/* TAB 1: 9:00 AM APPROVAL QUEUE */}
        {activeTab === 'queue' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-display font-bold">
                  9:00 AM Morning Approval Queue
                </h2>
                <p className="text-sm text-sand">
                  Review resume alignments for mismatched JDs and approve cold emails before sending.
                </p>
              </div>
              <button
                onClick={() => setShowAddJob(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold text-black text-sm font-semibold hover:bg-gold-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Job Manually
              </button>
            </div>

            {pendingJobs.length === 0 ? (
              <div className="bg-surface border border-carbon rounded-2xl p-10 text-center space-y-3">
                <Clock className="w-10 h-10 text-sand mx-auto opacity-60" />
                <p className="text-base font-medium">
                  No jobs waiting for approval right now.
                </p>
                <p className="text-sm text-sand max-w-lg mx-auto">
                  Upload your resume, sign into LinkedIn in the Antigravity Browser, or add a job manually to preview resume alignment and cold email drafting.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {pendingJobs.map((job) => (
                  <JobApprovalCard
                    key={job.id}
                    job={job}
                    onPatch={handlePatchJob}
                    onTailor={handleTailorJob}
                    onSaveGmailDraft={handleSaveGmailDraft}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: ALL APPLICATIONS PIPELINE */}
        {activeTab === 'pipeline' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search role, company, location..."
                  className="bg-surface border border-carbon rounded-xl px-3.5 py-2 text-sm text-ivory placeholder:text-sand/60 w-64"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as JobStatus | 'all')}
                  className="bg-surface border border-carbon rounded-xl px-3.5 py-2 text-sm text-ivory"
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold text-black text-sm font-semibold hover:bg-gold-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Job
              </button>
            </div>

            <div className="bg-surface border border-carbon rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-carbon text-xs text-sand uppercase">
                    <tr>
                      <th className="px-4 py-3">Role & Company</th>
                      <th className="px-4 py-3">Posted</th>
                      <th className="px-4 py-3">Match</th>
                      <th className="px-4 py-3">Hiring Manager</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-carbon">
                    {filteredJobs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sand">
                          No matching applications found.
                        </td>
                      </tr>
                    ) : (
                      filteredJobs.map((job) => (
                        <tr key={job.id} className="hover:bg-surface2/60">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-ivory">{job.title}</div>
                            <div className="text-xs text-sand">
                              {job.company} • {job.location}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-sand">{job.postedAgo}</td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs px-2 py-1 rounded bg-carbon text-gold">
                              {job.alignment.matchScore}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div>{job.coldEmail.hiringManagerName}</div>
                            <div className="text-sand">{job.coldEmail.to || 'No email yet'}</div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={job.status}
                              onChange={(e) =>
                                handlePatchJob(
                                  job.id,
                                  { status: e.target.value },
                                  `Status updated to ${STATUS_LABELS[e.target.value as JobStatus]}`
                                )
                              }
                              className={`text-xs px-2.5 py-1 rounded-full border bg-transparent ${
                                STATUS_STYLES[job.status]
                              }`}
                            >
                              {Object.entries(STATUS_LABELS).map(([k, label]) => (
                                <option key={k} value={k} className="bg-surface text-ivory">
                                  {label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <a
                                href={job.linkedinUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg hover:bg-carbon text-sand hover:text-ivory"
                                title="Open on LinkedIn"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                              <button
                                onClick={() => handleDeleteJob(job.id)}
                                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-sand hover:text-rose-300 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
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

        {/* TAB 3: RESUME & SKILLS */}
        {activeTab === 'resume' && (
          <section className="grid md:grid-cols-3 gap-6">
            <form
              onSubmit={handleSaveResume}
              className="md:col-span-2 bg-surface border border-carbon rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gold" />
                  Your Master Resume
                </h2>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-carbon hover:bg-zinc-700 text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-gold" />
                  Upload .txt / .md
                  <input
                    type="file"
                    accept=".txt,.md,.text"
                    onChange={handleResumeFile}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-sand mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ritik Mandal"
                    className="w-full bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-sand mb-1">Target Role</label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Full-Stack Engineer"
                    className="w-full bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-sand mb-1">
                  Resume Content (paste text or upload file above)
                </label>
                <textarea
                  rows={12}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your full resume text here..."
                  className="w-full bg-obsidian border border-carbon rounded-xl p-3 text-sm font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={savingResume}
                className="px-5 py-2.5 rounded-xl bg-gold text-black text-sm font-semibold hover:bg-gold-hover cursor-pointer disabled:opacity-50"
              >
                {savingResume ? 'Saving...' : 'Save Resume Profile'}
              </button>
            </form>

            <div className="bg-surface border border-carbon rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-display font-bold">Extracted Profile</h3>
              {state?.resume ? (
                <>
                  <div className="text-xs text-sand space-y-1">
                    <p>
                      <span className="text-ivory font-medium">File:</span>{' '}
                      {state.resume.fileName}
                    </p>
                    <p>
                      <span className="text-ivory font-medium">Updated:</span>{' '}
                      {new Date(state.resume.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-sand mb-2">Detected Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {state.resume.skills.map((skill) => (
                        <span
                          key={skill}
                          className="text-xs px-2.5 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-sand">
                  Save your resume to automatically extract skills for 24-hour LinkedIn job matching.
                </p>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: AUTOMATION */}
        {activeTab === 'automation' && (
          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-surface border border-carbon rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-gold" />
                Daily 9:00 AM Automation Loop
              </h2>
              <ol className="space-y-3 text-sm text-sand list-decimal list-inside">
                <li>
                  <span className="text-ivory font-medium">LinkedIn 24h Scan:</span>{' '}
                  Searches LinkedIn jobs posted in the last 24 hours matching your resume & target location.
                </li>
                <li>
                  <span className="text-ivory font-medium">Resume Alignment Check:</span>{' '}
                  Compares each JD against your master resume; if keywords/bullets don&apos;t align, generates tailored edits for approval.
                </li>
                <li>
                  <span className="text-ivory font-medium">Hiring Manager Cold Emails:</span>{' '}
                  Identifies the job poster/hiring manager, resolves their email ID, and drafts a personalized cold email.
                </li>
                <li>
                  <span className="text-ivory font-medium">9:00 AM Review & Send:</span>{' '}
                  Drafts wait in this dashboard and in your Gmail Drafts ({state?.integrations.gmail.email}) until you approve & send.
                </li>
                <li>
                  <span className="text-ivory font-medium">Runs Until Hired:</span>{' '}
                  Repeats daily at 9:00 AM IST until you mark an application as <span className="text-gold">Offer</span>.
                </li>
              </ol>
            </div>

            <div className="bg-surface border border-carbon rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold">Connected Accounts</h2>
              <div className="space-y-3 text-sm">
                <div className="p-3.5 rounded-xl bg-obsidian border border-carbon flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ivory">Gmail (Antigravity Plugin)</p>
                    <p className="text-xs text-sand">{state?.integrations.gmail.email}</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald/15 text-emerald border border-emerald/30">
                    Connected
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-obsidian border border-carbon flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ivory">LinkedIn Session</p>
                    <p className="text-xs text-sand">
                      Sign in via Antigravity Browser when prompted
                    </p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    {state?.integrations.linkedin.connected ? 'Active' : 'Awaiting Login'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Add Job Modal */}
      {showAddJob && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddJob}
            className="bg-surface border border-carbon rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold">Add Job for Tailoring & Draft</h3>
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="p-1 text-sand hover:text-ivory cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Job Title *"
                value={newJob.title}
                onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Company *"
                value={newJob.company}
                onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="Location (e.g. Goa, Remote)"
                value={newJob.location}
                onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="LinkedIn Job URL"
                value={newJob.linkedinUrl}
                onChange={(e) => setNewJob({ ...newJob, linkedinUrl: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="Hiring Manager Name"
                value={newJob.hiringManagerName}
                onChange={(e) => setNewJob({ ...newJob, hiringManagerName: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="Hiring Manager Email"
                value={newJob.hiringManagerEmail}
                onChange={(e) => setNewJob({ ...newJob, hiringManagerEmail: e.target.value })}
                className="bg-obsidian border border-carbon rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={5}
              required
              placeholder="Paste Job Description *"
              value={newJob.description}
              onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
              className="w-full bg-obsidian border border-carbon rounded-xl p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="px-4 py-2 rounded-xl bg-carbon text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gold text-black text-sm font-semibold hover:bg-gold-hover cursor-pointer"
              >
                Add & Tailor
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function JobApprovalCard({
  job,
  onPatch,
  onTailor,
  onSaveGmailDraft,
}: {
  job: TrackedJob;
  onPatch: (id: string, patch: Record<string, unknown>, message?: string) => Promise<void>;
  onTailor: (id: string) => Promise<void>;
  onSaveGmailDraft: (id: string) => Promise<void>;
}) {
  const [emailTo, setEmailTo] = useState(job.coldEmail.to);
  const [emailSubject, setEmailSubject] = useState(job.coldEmail.subject);
  const [emailBody, setEmailBody] = useState(job.coldEmail.body);

  useEffect(() => {
    setEmailTo(job.coldEmail.to);
    setEmailSubject(job.coldEmail.subject);
    setEmailBody(job.coldEmail.body);
  }, [job.coldEmail.to, job.coldEmail.subject, job.coldEmail.body]);

  return (
    <div className="bg-surface border border-carbon rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-carbon pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-display font-bold">{job.title}</h3>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30 font-mono">
              {job.alignment.matchScore}% Match
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-carbon text-sand">
              {job.postedAgo}
            </span>
          </div>
          <p className="text-sm text-sand mt-0.5">
            {job.company} • {job.location}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onTailor(job.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-carbon hover:bg-zinc-700 text-xs font-medium cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gold" />
            Re-Tailor
          </button>
          <a
            href={job.linkedinUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            LinkedIn Post
          </a>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Resume Alignment */}
        <div className="bg-obsidian border border-carbon rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <FileText className="w-4 h-4 text-gold" />
              Resume Alignment
            </h4>
            <span className="text-xs text-sand capitalize">
              Status: {job.alignment.approvalStatus}
            </span>
          </div>

          {job.alignment.missingKeywords.length > 0 && (
            <div>
              <p className="text-xs text-amber-300 mb-1">Missing JD Keywords:</p>
              <div className="flex flex-wrap gap-1.5">
                {job.alignment.missingKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="text-xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {job.alignment.tailoredSummary && (
            <div>
              <p className="text-xs text-sand mb-1">Tailored Summary:</p>
              <p className="text-xs text-ivory/90 leading-relaxed">
                {job.alignment.tailoredSummary}
              </p>
            </div>
          )}

          {job.alignment.tailoredBullets.length > 0 && (
            <ul className="space-y-1.5 text-xs text-ivory/85 list-disc list-inside">
              {job.alignment.tailoredBullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={() =>
                onPatch(
                  job.id,
                  {
                    alignment: { approvalStatus: 'approved' },
                    status:
                      job.coldEmail.approvalStatus === 'approved'
                        ? 'approved'
                        : 'pending_approval',
                  },
                  'Tailored resume approved!'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald/15 border border-emerald/30 text-emerald text-xs font-medium cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Approve Resume
            </button>
          </div>
        </div>

        {/* Right: Cold Email Draft */}
        <div className="bg-obsidian border border-carbon rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <Mail className="w-4 h-4 text-gold" />
              Cold Email to {job.coldEmail.hiringManagerName}
            </h4>
            {job.coldEmail.gmailDraftId && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald">
                <CheckCircle2 className="w-3.5 h-3.5" />
                In Gmail Drafts
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs">
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="Hiring manager email (e.g. name@company.com)"
              className="w-full bg-surface border border-carbon rounded-lg px-2.5 py-1.5 text-ivory"
            />
            <input
              type="text"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Email Subject"
              className="w-full bg-surface border border-carbon rounded-lg px-2.5 py-1.5 text-ivory"
            />
            <textarea
              rows={5}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              className="w-full bg-surface border border-carbon rounded-lg p-2.5 text-ivory font-sans leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={async () => {
                await onPatch(
                  job.id,
                  {
                    coldEmail: {
                      to: emailTo,
                      subject: emailSubject,
                      body: emailBody,
                      approvalStatus: 'approved',
                    },
                  },
                  'Cold email changes saved & approved.'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald/15 border border-emerald/30 text-emerald text-xs font-medium cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Approve Email
            </button>
            <button
              onClick={async () => {
                await onPatch(job.id, {
                  coldEmail: { to: emailTo, subject: emailSubject, body: emailBody },
                });
                await onSaveGmailDraft(job.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold text-black text-xs font-semibold hover:bg-gold-hover cursor-pointer"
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
