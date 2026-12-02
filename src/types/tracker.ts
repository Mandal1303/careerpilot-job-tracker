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
