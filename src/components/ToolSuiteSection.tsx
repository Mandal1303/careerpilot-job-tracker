import { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Film,
  IndianRupee,
  MapPin,
  MessageSquare,
} from 'lucide-react';
import { TOOL_SUITE, ToolSuiteItem } from '../data/growthosData';

interface ToolSuiteSectionProps {
  onJumpToMap: () => void;
  onOpenDemo: (defaultTool?: string) => void;
}

function ToolPreviewPanel({
  toolId,
  onJumpToMap,
}: {
  toolId: ToolSuiteItem['id'];
  onJumpToMap: () => void;
}) {
  if (toolId === 'crm') {
    const columns = [
      {
        stage: 'New Inquiry',
        count: 14,
        deals: [
          { name: 'Swastik Pharmacy', value: '₹42,000', note: 'POS + UPI QR' },
          { name: 'Veda Diagnostics', value: '₹78,000', note: 'WhatsApp Bot' },
        ],
      },
      {
        stage: 'Demo Scheduled',
        count: 8,
        deals: [
          { name: 'Kothrud Fresh Mart', value: '₹1,15,000', note: '3 Outlets' },
          { name: 'Aakriti Studio', value: '₹64,000', note: 'Salon Suite' },
        ],
      },
      {
        stage: 'Won & Active',
        count: 23,
        deals: [
          { name: 'Deccan Electronics', value: '₹1,80,000', note: 'Live Sync' },
        ],
      },
    ];
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {columns.map((col) => (
          <div
            key={col.stage}
            className="rounded-xl border border-carbon bg-obsidian p-3.5"
          >
            <div className="flex items-center justify-between text-xs pb-2.5 border-b border-carbon">
              <span className="font-semibold text-ivory">{col.stage}</span>
              <span className="font-mono tabular-nums text-gold">
                {col.count}
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {col.deals.map((deal) => (
                <div
                  key={deal.name}
                  className="rounded-lg border border-carbon bg-surface p-2.5"
                >
                  <p className="text-xs font-semibold text-ivory truncate">
                    {deal.name}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-mono tabular-nums text-emerald">
                      {deal.value}
                    </span>
                    <span className="text-sand">{deal.note}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (toolId === 'brain') {
    return (
      <div className="rounded-xl border border-carbon bg-obsidian p-4 space-y-3.5">
        <div className="flex items-center justify-between border-b border-carbon pb-3">
          <div className="flex items-center gap-2 text-xs text-ivory font-semibold">
            <FileText className="w-4 h-4 text-gold" aria-hidden="true" />
            <span>Verified Memory Store · 4 Source Files</span>
          </div>
          <span className="font-mono text-[11px] text-emerald">
            Strict Grounding
          </span>
        </div>
        <div className="rounded-lg border border-carbon bg-surface p-3.5 text-xs">
          <p className="text-sand">Customer Query</p>
          <p className="mt-1 text-ivory font-medium">
            “Does the 3-outlet POS bundle include GST ledger export and Meta WhatsApp onboarding?”
          </p>
        </div>
        <div className="rounded-lg border border-gold/40 bg-[#1a1810] p-3.5 text-xs">
          <div className="flex items-center gap-1.5 text-gold font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Grounded Draft · Source: GrowthOS_RateCard_FY26.pdf (p. 4)</span>
          </div>
          <p className="mt-1.5 text-ivory/90 leading-relaxed">
            Yes. The multi-outlet plan includes automated GST XLSX exports, UPI QR reconciliation, and official Meta Cloud WhatsApp template provisioning with zero extra setup fee.
          </p>
        </div>
      </div>
    );
  }

  if (toolId === 'reels') {
    const scenes = [
      { time: '00–03s', label: 'Opening Hook', copy: 'Close-up on busy checkout counter; text overlay on instant UPI + WhatsApp receipt.' },
      { time: '03–09s', label: 'Proof Demo', copy: 'Split screen showing live order synced into GrowthOS Kanban board.' },
      { time: '09–15s', label: 'WhatsApp CTA', copy: 'Reply “DEMO” on WhatsApp to unlock your city’s merchant deployment plan.' },
    ];
    return (
      <div className="rounded-xl border border-carbon bg-obsidian p-4">
        <div className="flex items-center justify-between pb-3 border-b border-carbon">
          <div className="flex items-center gap-2 text-xs font-semibold text-ivory">
            <Film className="w-4 h-4 text-gold" aria-hidden="true" />
            <span>9:16 Vertical Storyboard · Retail Launch</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-sand">
            15s Cut
          </span>
        </div>
        <div className="mt-3 space-y-2.5">
          {scenes.map((scene) => (
            <div
              key={scene.time}
              className="rounded-lg border border-carbon bg-surface p-3 flex items-start gap-3"
            >
              <span className="font-mono text-[11px] tabular-nums text-gold shrink-0 pt-0.5">
                {scene.time}
              </span>
              <div>
                <p className="text-xs font-semibold text-ivory">{scene.label}</p>
                <p className="mt-0.5 text-xs text-sand leading-relaxed">
                  {scene.copy}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (toolId === 'sales') {
    const entries = [
      { id: 'INV-4821', merchant: 'Deccan Electronics', mode: 'Dynamic UPI QR', amount: '₹24,500', status: 'Settled' },
      { id: 'INV-4820', merchant: 'Kothrud Fresh Mart', mode: 'POS Card', amount: '₹18,900', status: 'Settled' },
      { id: 'INV-4819', merchant: 'Aakriti Studio', mode: 'Net Banking', amount: '₹32,000', status: 'GST Synced' },
    ];
    return (
      <div className="rounded-xl border border-carbon bg-obsidian overflow-hidden">
        <div className="px-4 py-3 border-b border-carbon flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ivory">
            <IndianRupee className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
            <span>Unified Payment Reconciliation</span>
          </span>
          <span className="font-mono text-[11px] text-emerald">XLSX Ready</span>
        </div>
        <div className="divide-y divide-carbon">
          {entries.map((row) => (
            <div
              key={row.id}
              className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-ivory truncate">{row.merchant}</p>
                <p className="text-sand font-mono text-[11px]">
                  {row.id} · {row.mode}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono font-bold tabular-nums text-ivory">
                  {row.amount}
                </p>
                <p className="text-[11px] text-emerald">{row.status}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-carbon bg-obsidian p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface border border-carbon flex items-center justify-center shrink-0">
          <MapPin className="w-5 h-5 text-gold" aria-hidden="true" />
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ivory">
            Live Google Maps Platform Discovery Active Above
          </p>
          <p className="mt-1 text-xs text-sand leading-relaxed">
            Query verified supermarkets, pharmacies, clinics, salons, and restaurants across Pune, Mumbai, Bengaluru, New Delhi, Hyderabad, and Chennai directly via Places API (New).
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-carbon">
        <span className="font-mono text-xs text-sand">
          Synced with 3D Spatial Core
        </span>
        <button
          type="button"
          onClick={onJumpToMap}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gold hover:bg-gold-hover px-3.5 py-2 text-xs font-semibold text-black transition-colors cursor-pointer"
        >
          <span>Launch Territory Map</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ToolSuiteSection({
  onJumpToMap,
  onOpenDemo,
}: ToolSuiteSectionProps) {
  const [activeToolId, setActiveToolId] = useState<ToolSuiteItem['id']>('crm');
  const activeTool =
    TOOL_SUITE.find((t) => t.id === activeToolId) ?? TOOL_SUITE[0];

  return (
    <section
      id="tools"
      aria-labelledby="tool-suite-heading"
      className="px-5 sm:px-8 py-20 sm:py-24 border-b border-carbon bg-surface/40"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-gold tracking-wide">
              Platform Tool Suite
            </p>
            <h2
              id="tool-suite-heading"
              className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-ivory [text-wrap:balance]"
            >
              Five flagship workspaces.{' '}
              <span className="text-sand">Built for daily velocity.</span>
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="GrowthOS Platform Tools"
            className="flex flex-wrap gap-2"
          >
            {TOOL_SUITE.map((tool) => {
              const isSelected = tool.id === activeToolId;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveToolId(tool.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    isSelected
                      ? 'bg-gold border-gold text-black font-semibold'
                      : 'bg-obsidian border-carbon text-sand hover:text-ivory hover:border-sand/40'
                  }`}
                >
                  {tool.tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          aria-label={activeTool.title}
          className="mt-8 rounded-2xl border border-carbon bg-surface p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-8 items-center"
        >
          <div>
            <p className="text-xs font-mono text-gold">{activeTool.kicker}</p>
            <h3 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-ivory">
              {activeTool.title}
            </h3>
            <p className="mt-3 text-sm sm:text-base text-sand leading-relaxed">
              {activeTool.description}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 pt-6 border-t border-carbon">
              {activeTool.metrics.map((metric) => (
                <div key={metric.label}>
                  <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-ivory">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs text-sand">{metric.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onOpenDemo(activeTool.tabLabel)}
                className="inline-flex items-center gap-2 rounded-xl bg-gold hover:bg-gold-hover px-5 py-2.5 text-sm font-semibold text-black transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                <span>Request Live Demo</span>
              </button>
            </div>
          </div>

          <ToolPreviewPanel toolId={activeTool.id} onJumpToMap={onJumpToMap} />
        </div>
      </div>
    </section>
  );
}
