/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { TERRITORY_HUBS } from './data/growthosData';
import {
  addLeadToCrmQueue,
  PlaceLeadInput,
  QueuedCrmLead,
} from './utils/spatialMath';
import { SpatialCoreViewport } from './components/SpatialCoreViewport';
import { TerritoryMapSection } from './components/TerritoryMapSection';
import { EcosystemSection } from './components/EcosystemSection';
import { ToolSuiteSection } from './components/ToolSuiteSection';
import { LowerWebsiteSections, Navbar } from './components/WebsiteSections';
import { CrmQueueDrawer, DemoModal } from './components/DemoModal';

export default function App() {
  const [selectedHubId, setSelectedHubId] = useState(TERRITORY_HUBS[0].id);
  const [crmQueue, setCrmQueue] = useState<QueuedCrmLead[]>([]);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoDefaultTool, setDemoDefaultTool] = useState('Full Platform');
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  const activeHub =
    TERRITORY_HUBS.find((h) => h.id === selectedHubId) ?? TERRITORY_HUBS[0];

  const handleQueueLead = useCallback((lead: PlaceLeadInput) => {
    setCrmQueue((prev) => addLeadToCrmQueue(prev, lead).queue);
  }, []);

  const handleRemoveLead = useCallback((placeId: string) => {
    setCrmQueue((prev) => prev.filter((item) => item.placeId !== placeId));
  }, []);

  const handleClearQueue = useCallback(() => {
    setCrmQueue([]);
  }, []);

  const handleOpenDemo = useCallback((defaultTool?: string) => {
    setDemoDefaultTool(defaultTool || 'Full Platform');
    setDemoModalOpen(true);
  }, []);

  const handleJumpToMap = useCallback(() => {
    const el = document.getElementById('territory-map');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <div className="min-h-screen bg-obsidian text-ivory selection:bg-gold selection:text-black">
      {quotaExceeded && (
        <div
          role="status"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          Daily demo map quota reached. To continue with unlimited requests, connect your own Google Cloud API key —{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold hover:text-amber-950"
          >
            learn how to upgrade
          </a>
          .
        </div>
      )}

      <Navbar
        onOpenDemo={handleOpenDemo}
        queueCount={crmQueue.length}
        onOpenQueue={() => setQueueDrawerOpen(true)}
      />

      <main>
        <SpatialCoreViewport
          selectedHubId={selectedHubId}
          onSelectHub={setSelectedHubId}
          onJumpToMap={handleJumpToMap}
        />

        <TerritoryMapSection
          selectedHubId={selectedHubId}
          onSelectHub={setSelectedHubId}
          crmQueue={crmQueue}
          onQueueLead={handleQueueLead}
          onOpenQueueDrawer={() => setQueueDrawerOpen(true)}
        />

        <EcosystemSection
          onOpenDemo={handleOpenDemo}
          onJumpToMap={handleJumpToMap}
        />

        <ToolSuiteSection
          onJumpToMap={handleJumpToMap}
          onOpenDemo={handleOpenDemo}
        />

        <LowerWebsiteSections onOpenDemo={handleOpenDemo} />
      </main>

      <DemoModal
        open={demoModalOpen}
        defaultTool={demoDefaultTool}
        defaultCity={activeHub.city}
        onClose={() => setDemoModalOpen(false)}
      />

      <CrmQueueDrawer
        open={queueDrawerOpen}
        queue={crmQueue}
        onClose={() => setQueueDrawerOpen(false)}
        onRemoveLead={handleRemoveLead}
        onClearQueue={handleClearQueue}
        onBookWithQueue={() => {
          setQueueDrawerOpen(false);
          handleOpenDemo('Prospect Intel');
        }}
      />
    </div>
  );
}
