import { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  Film,
  IndianRupee,
  MapPin,
  Megaphone,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { ECOSYSTEM_MODULES } from '../data/growthosData';

interface EcosystemSectionProps {
  onOpenDemo: (defaultTool?: string) => void;
  onJumpToMap: () => void;
}

const MODULE_ICONS: Record<string, typeof MessageSquare> = {
  'whatsapp-crm': MessageSquare,
  'business-brain': Brain,
  'reel-studio': Film,
  'sales-ledger': IndianRupee,
  campaigns: Megaphone,
  'prospect-intel': MapPin,
  'enterprise-hub': ShieldCheck,
};

export function EcosystemSection({
  onOpenDemo,
  onJumpToMap,
}: EcosystemSectionProps) {
  const [activeId, setActiveId] = useState(ECOSYSTEM_MODULES[0].id);
  const active =
    ECOSYSTEM_MODULES.find((m) => m.id === activeId) ?? ECOSYSTEM_MODULES[0];
  const ActiveIcon = MODULE_ICONS[active.id] ?? MessageSquare;

  return (
    <section
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      className="px-5 sm:px-8 py-20 sm:py-24 border-b border-carbon bg-obsidian"
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-gold tracking-wide">
            7-Module Architecture
          </p>
          <h2
            id="ecosystem-heading"
            className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-ivory [text-wrap:balance]"
          >
            Every commercial workflow.{' '}
            <span className="text-sand">Shared memory, zero silos.</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-sand leading-relaxed">
            Each orbiting module in the 3D Spatial Core connects to the same tenant ledger, verified Business Brain, and Meta Cloud WhatsApp workspace.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-[1.05fr_1.2fr] gap-6 items-start">
          {/* Module Selector Rail */}
          <div
            role="tablist"
            aria-label="GrowthOS Ecosystem Modules"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5"
          >
            {ECOSYSTEM_MODULES.map((mod) => {
              const Icon = MODULE_ICONS[mod.id] ?? MessageSquare;
              const isSelected = mod.id === active.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveId(mod.id)}
                  className={`w-full text-left rounded-xl border px-4 py-3.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#1b1a14] border-gold text-ivory'
                      : 'bg-surface border-carbon text-sand hover:text-ivory hover:border-sand/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-gold text-black'
                          : 'bg-obsidian border border-carbon text-gold'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="block font-display text-sm font-bold truncate text-ivory">
                        {mod.name}
                      </span>
                      <span className="block text-xs text-sand truncate">
                        {mod.category}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-sand shrink-0">
                    {mod.no}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Module Detail Panel */}
          <div
            role="tabpanel"
            aria-label={active.name}
            className="rounded-2xl border border-carbon bg-surface p-6 sm:p-8 flex flex-col justify-between min-h-[420px]"
          >
            <div>
              <div className="flex items-center justify-between gap-4 pb-6 border-b border-carbon">
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center border border-carbon bg-obsidian"
                    style={{ color: active.accentHex }}
                  >
                    <ActiveIcon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-sand">
                      Module {active.no} · {active.category}
                    </p>
                    <h3 className="font-display text-2xl font-extrabold text-ivory mt-0.5">
                      {active.name}
                    </h3>
                  </div>
                </div>
              </div>

              <p className="mt-6 text-sm sm:text-base text-ivory/90 leading-relaxed">
                {active.summary}
              </p>

              <div className="mt-6">
                <p className="text-xs font-medium text-sand uppercase tracking-wider">
                  Core Capabilities
                </p>
                <ul className="mt-3 space-y-3">
                  {active.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="flex items-start gap-2.5 text-sm text-ivory/90"
                    >
                      <Check
                        className="w-4 h-4 text-emerald shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-carbon flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenDemo(active.shortName)}
                className="inline-flex items-center gap-2 rounded-xl bg-gold hover:bg-gold-hover px-5 py-2.5 text-sm font-semibold text-black transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Schedule {active.shortName} Walkthrough</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {active.id === 'prospect-intel' && (
                <button
                  type="button"
                  onClick={onJumpToMap}
                  className="inline-flex items-center gap-2 rounded-xl border border-carbon bg-obsidian hover:border-gold/60 px-4 py-2.5 text-sm font-medium text-ivory transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-gold" aria-hidden="true" />
                  <span>Open Live Google Map</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
