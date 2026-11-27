import { useEffect, useState } from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';
import {
  DemoBookingPayload,
  QueuedCrmLead,
  validateDemoBooking,
} from '../utils/spatialMath';

interface DemoModalProps {
  open: boolean;
  defaultTool?: string;
  defaultCity?: string;
  onClose: () => void;
}

export function DemoModal({
  open,
  defaultTool = 'WhatsApp CRM',
  defaultCity = 'Pune',
  onClose,
}: DemoModalProps) {
  const [form, setForm] = useState<DemoBookingPayload>({
    fullName: '',
    companyName: '',
    whatsappPhone: '',
    city: defaultCity,
    primaryTool: defaultTool,
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof DemoBookingPayload, string>>
  >({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setForm((prev) => ({
        ...prev,
        city: prev.city || defaultCity,
        primaryTool: defaultTool || prev.primaryTool,
      }));
      setErrors({});
      setSubmitted(false);
    }
  }, [open, defaultTool, defaultCity]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateDemoBooking(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-6"
    >
      <div className="w-full max-w-lg rounded-2xl border border-carbon bg-surface p-6 sm:p-7 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-gold">GrowthOS Walkthrough</p>
            <h2
              id="demo-modal-title"
              className="mt-1 font-display text-xl font-extrabold text-ivory"
            >
              Book a Live Platform Demo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo dialog"
            className="rounded-lg border border-carbon bg-obsidian p-1.5 text-sand hover:text-ivory cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-emerald/40 bg-emerald/10 p-5 text-center">
            <CheckCircle2
              className="w-9 h-9 text-emerald mx-auto"
              aria-hidden="true"
            />
            <h3 className="mt-3 font-display text-lg font-bold text-ivory">
              Demo Request Confirmed
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-sand leading-relaxed">
              Thank you, <span className="text-ivory font-medium">{form.fullName}</span>. Our onboarding engineer will message{' '}
              <span className="font-mono text-ivory">{form.whatsappPhone}</span> on WhatsApp regarding{' '}
              <span className="text-ivory">{form.companyName}</span> ({form.city}).
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-xl bg-gold hover:bg-gold-hover px-5 py-2.5 text-sm font-semibold text-black cursor-pointer"
            >
              Return to GrowthOS
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="demo-full-name"
                  className="block text-xs font-medium text-sand mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="demo-full-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  placeholder="Rohan Kulkarni"
                  className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-sand/50 focus:border-gold focus:outline-none"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-amber-400" role="alert">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="demo-company-name"
                  className="block text-xs font-medium text-sand mb-1.5"
                >
                  Company / Store Name
                </label>
                <input
                  id="demo-company-name"
                  type="text"
                  value={form.companyName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  placeholder="Deccan Retail Pvt. Ltd."
                  className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-sand/50 focus:border-gold focus:outline-none"
                />
                {errors.companyName && (
                  <p className="mt-1 text-xs text-amber-400" role="alert">
                    {errors.companyName}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="demo-whatsapp"
                  className="block text-xs font-medium text-sand mb-1.5"
                >
                  WhatsApp Number
                </label>
                <input
                  id="demo-whatsapp"
                  type="tel"
                  value={form.whatsappPhone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, whatsappPhone: e.target.value }))
                  }
                  placeholder="+91 98220 12345"
                  className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-sand/50 focus:border-gold focus:outline-none"
                />
                {errors.whatsappPhone && (
                  <p className="mt-1 text-xs text-amber-400" role="alert">
                    {errors.whatsappPhone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="demo-city"
                  className="block text-xs font-medium text-sand mb-1.5"
                >
                  Operating City
                </label>
                <input
                  id="demo-city"
                  type="text"
                  value={form.city}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="Pune, Maharashtra"
                  className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-sand/50 focus:border-gold focus:outline-none"
                />
                {errors.city && (
                  <p className="mt-1 text-xs text-amber-400" role="alert">
                    {errors.city}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="demo-tool"
                className="block text-xs font-medium text-sand mb-1.5"
              >
                Primary Focus Module
              </label>
              <select
                id="demo-tool"
                value={form.primaryTool}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, primaryTool: e.target.value }))
                }
                className="w-full rounded-xl border border-carbon bg-obsidian px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
              >
                <option value="Full Platform">Full GrowthOS Platform</option>
                <option value="WhatsApp CRM">Meta Cloud WhatsApp CRM</option>
                <option value="Prospect Intel">Live Territory Map & Places Intel</option>
                <option value="Business Brain">Grounded Business Brain AI</option>
                <option value="Sales Ledger">Unified Sales & UPI Ledger</option>
                <option value="Reel Studio">9:16 AI Reel Studio</option>
              </select>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-carbon bg-obsidian px-4 py-2.5 text-sm font-medium text-sand hover:text-ivory cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gold hover:bg-gold-hover px-5 py-2.5 text-sm font-semibold text-black cursor-pointer"
              >
                Confirm Walkthrough
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface CrmQueueDrawerProps {
  open: boolean;
  queue: QueuedCrmLead[];
  onClose: () => void;
  onRemoveLead: (placeId: string) => void;
  onClearQueue: () => void;
  onBookWithQueue: () => void;
}

export function CrmQueueDrawer({
  open,
  queue,
  onClose,
  onRemoveLead,
  onClearQueue,
  onBookWithQueue,
}: CrmQueueDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-queue-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
    >
      <div className="w-full max-w-md h-full border-l border-carbon bg-surface flex flex-col">
        <div className="px-5 py-4 border-b border-carbon flex items-center justify-between">
          <div>
            <h2
              id="crm-queue-title"
              className="font-display text-base font-bold text-ivory"
            >
              WhatsApp CRM Outreach Queue
            </h2>
            <p className="text-xs text-sand mt-0.5">
              {queue.length} verified merchant{queue.length === 1 ? '' : 's'} ready for dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CRM queue"
            className="rounded-lg border border-carbon bg-obsidian p-1.5 text-sand hover:text-ivory cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-carbon">
          {queue.length === 0 ? (
            <div className="p-8 text-center text-sand">
              <p className="text-sm font-semibold text-ivory">
                No merchants queued yet
              </p>
              <p className="mt-1.5 text-xs leading-relaxed">
                Select any live merchant pin or result card in the Territory Intelligence Map to stage it for WhatsApp CRM outreach.
              </p>
            </div>
          ) : (
            queue.map((lead) => (
              <div
                key={lead.placeId}
                className="p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-ivory truncate">
                    {lead.displayName}
                  </p>
                  <p className="mt-0.5 text-xs text-sand line-clamp-2">
                    {lead.formattedAddress}
                  </p>
                  <p className="mt-1.5 text-[11px] font-mono text-emerald">
                    Fit {lead.fitScore}/100 · {lead.priorityTier} · {lead.city}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveLead(lead.placeId)}
                  aria-label={`Remove ${lead.displayName} from queue`}
                  className="rounded-lg border border-carbon bg-obsidian p-1.5 text-sand hover:text-ivory cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-carbon flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClearQueue}
            disabled={queue.length === 0}
            className="rounded-xl border border-carbon bg-obsidian px-3.5 py-2 text-xs font-medium text-sand hover:text-ivory disabled:opacity-40 cursor-pointer"
          >
            Clear Queue
          </button>
          <button
            type="button"
            onClick={onBookWithQueue}
            className="rounded-xl bg-gold hover:bg-gold-hover px-4 py-2 text-xs font-semibold text-black cursor-pointer"
          >
            Sync with GrowthOS Demo
          </button>
        </div>
      </div>
    </div>
  );
}
