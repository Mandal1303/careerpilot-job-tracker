export interface EcosystemModule {
  id: string;
  no: string;
  name: string;
  shortName: string;
  category: string;
  summary: string;
  capabilities: string[];
  accentHex: string;
}

export interface TerritoryHub {
  id: string;
  city: string;
  state: string;
  regionLabel: string;
  lat: number;
  lng: number;
  defaultZoom: number;
  commercialFocus: string;
}

export interface SearchCategoryOption {
  id: string;
  label: string;
  queryTerm: string;
  includedType?: string;
}

export interface ToolSuiteItem {
  id: 'crm' | 'brain' | 'reels' | 'sales' | 'discovery';
  tabLabel: string;
  kicker: string;
  title: string;
  description: string;
  metrics: { label: string; value: string }[];
}

export interface VerticalSolution {
  id: string;
  sector: string;
  title: string;
  description: string;
  highlights: string[];
  outcome: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export const ECOSYSTEM_MODULES: EcosystemModule[] = [
  {
    id: 'whatsapp-crm',
    no: '01',
    name: 'Meta Cloud WhatsApp CRM',
    shortName: 'WhatsApp CRM',
    category: 'Sales Operations',
    summary:
      'Visual Kanban pipeline with direct two-way browser WhatsApp chatting, deal tags, and automated follow-ups inside the official 24-hour Meta service window.',
    capabilities: [
      'New to Contacted to Demo Scheduled to Won stages',
      'Verified green-badge template broadcasts',
      'Direct lead-card chat history and task ownership',
    ],
    accentHex: '#10b981',
  },
  {
    id: 'business-brain',
    no: '02',
    name: 'Grounded Business Brain',
    shortName: 'Business Brain',
    category: 'Enterprise Knowledge',
    summary:
      'Verified repository for catalogs, rate cards, and SOPs so AI drafts and customer replies stay strictly grounded in your source documents with zero invented facts.',
    capabilities: [
      'Indexed PDF and DOCX rate cards and catalogs',
      'Exact source citation verification per response',
      'Automatic human-review escalation for missing facts',
    ],
    accentHex: '#ffd60a',
  },
  {
    id: 'reel-studio',
    no: '03',
    name: '9:16 AI Reel Studio',
    shortName: 'Reel Studio',
    category: 'Content Production',
    summary:
      'Convert product highlights into vertical 9:16 video scripts, scene-by-scene storyboards, and WhatsApp call-to-action flows for Instagram Reels and Shorts.',
    capabilities: [
      'Niche-calibrated opening hooks and pacing',
      'Scene-by-scene visual directions and voiceover timing',
      'Direct WhatsApp inbound keyword call-to-actions',
    ],
    accentHex: '#f59e0b',
  },
  {
    id: 'sales-ledger',
    no: '04',
    name: 'Unified Sales & UPI Ledger',
    shortName: 'Sales Ledger',
    category: 'Financial Operations',
    summary:
      'Track transactions across Dynamic UPI QR, POS cards, net banking, and cash with real-time CRM contact reconciliation and one-click XLSX and GST exports.',
    capabilities: [
      'UPI QR, POS terminal, cash, and net banking sync',
      'Automated GST-compliant invoice generation',
      'Two-way Excel and CSV bulk reconciliation',
    ],
    accentHex: '#10b981',
  },
  {
    id: 'campaigns',
    no: '05',
    name: 'Omnichannel Campaigns',
    shortName: 'Campaigns',
    category: 'Marketing Automation',
    summary:
      'Orchestrate segmented customer journeys across WhatsApp, Email, and SMS with delivery telemetry and strict opt-out compliance.',
    capabilities: [
      'Segmentation by geography, spend, and stage',
      'Multi-step festival and renewal drip sequences',
      'Delivery, read, and reply attribution tracking',
    ],
    accentHex: '#ffd60a',
  },
  {
    id: 'prospect-intel',
    no: '06',
    name: 'Prospect Intelligence',
    shortName: 'Prospect Intel',
    category: 'Territory Acquisition',
    summary:
      'Live geospatial discovery across all 36 Indian states and union territories powered by Google Maps Platform, streaming qualified businesses directly into your CRM.',
    capabilities: [
      'Live Google Places search across Indian business hubs',
      'Commercial readiness scoring and verification',
      'One-click push into WhatsApp CRM outreach queue',
    ],
    accentHex: '#38bdf8',
  },
  {
    id: 'enterprise-hub',
    no: '07',
    name: 'Multi-Tenant Enterprise Hub',
    shortName: 'Enterprise Hub',
    category: 'Governance & Security',
    summary:
      'Row-level organization isolation, role-based workspace switching, 10-minute terminal auto-lock, and daily AES-256 encrypted disaster recovery.',
    capabilities: [
      'Admin, Manager, Field Agent, and Tenant RBAC roles',
      '10-minute inactivity auto-lock protection',
      'Automated daily AES-256 encrypted backups',
    ],
    accentHex: '#ffd60a',
  },
];

export const TERRITORY_HUBS: TerritoryHub[] = [
  {
    id: 'pune',
    city: 'Pune',
    state: 'Maharashtra',
    regionLabel: 'West Hub',
    lat: 18.5204,
    lng: 73.8567,
    defaultZoom: 13,
    commercialFocus: 'Retail corridors, SaaS & healthcare clinics',
  },
  {
    id: 'mumbai',
    city: 'Mumbai',
    state: 'Maharashtra',
    regionLabel: 'Financial Capital',
    lat: 19.076,
    lng: 72.8777,
    defaultZoom: 13,
    commercialFocus: 'High-density fintech POS & F&B chains',
  },
  {
    id: 'bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    regionLabel: 'South Tech Hub',
    lat: 12.9716,
    lng: 77.5946,
    defaultZoom: 13,
    commercialFocus: 'UPI-native retail, salons & specialty clinics',
  },
  {
    id: 'delhi',
    city: 'New Delhi',
    state: 'Delhi NCR',
    regionLabel: 'North Hub',
    lat: 28.6139,
    lng: 77.209,
    defaultZoom: 13,
    commercialFocus: 'Wholesale markets, pharmacies & apparel',
  },
  {
    id: 'hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    regionLabel: 'Deccan Hub',
    lat: 17.385,
    lng: 78.4867,
    defaultZoom: 13,
    commercialFocus: 'Diagnostics, pharma retail & hospitality',
  },
  {
    id: 'chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    regionLabel: 'Coastal Hub',
    lat: 13.0827,
    lng: 80.2707,
    defaultZoom: 13,
    commercialFocus: 'Auto services, electronics & supermarkets',
  },
];

export const SEARCH_CATEGORIES: SearchCategoryOption[] = [
  { id: 'grocery', label: 'Grocery & Supermarkets', queryTerm: 'supermarket grocery store', includedType: 'supermarket' },
  { id: 'pharmacy', label: 'Pharmacies', queryTerm: 'pharmacy medical store', includedType: 'pharmacy' },
  { id: 'restaurant', label: 'Restaurants & Cafes', queryTerm: 'restaurant cafe', includedType: 'restaurant' },
  { id: 'electronics', label: 'Electronics Stores', queryTerm: 'electronics store', includedType: 'electronics_store' },
  { id: 'salon', label: 'Salons & Beauty', queryTerm: 'beauty salon studio', includedType: 'beauty_salon' },
  { id: 'clinic', label: 'Clinics & Diagnostics', queryTerm: 'medical clinic diagnostics' },
];

export const TOOL_SUITE: ToolSuiteItem[] = [
  {
    id: 'crm',
    tabLabel: 'WhatsApp CRM',
    kicker: 'Flagship Application 01',
    title: 'Meta Cloud WhatsApp CRM',
    description:
      'Move customer inquiries out of personal phones into a shared visual Kanban board with direct browser messaging, automated follow-ups, and approved Meta templates.',
    metrics: [
      { label: 'Template Open Rate', value: '98.2%' },
      { label: 'Median Reply Time', value: '< 45s' },
      { label: 'Pipeline Velocity', value: '3.4x' },
    ],
  },
  {
    id: 'brain',
    tabLabel: 'Business Brain',
    kicker: 'Flagship Application 02',
    title: 'Grounded Business Brain AI',
    description:
      'Upload product catalogs, pricing tiers, and service policies once. Every draft and agent answer cites your verified files and escalates gaps instead of guessing.',
    metrics: [
      { label: 'Fabricated Claims', value: '0.0%' },
      { label: 'Citation Coverage', value: '100%' },
      { label: 'Indexed Formats', value: 'PDF / DOCX' },
    ],
  },
  {
    id: 'reels',
    tabLabel: 'AI Reel Studio',
    kicker: 'Flagship Application 03',
    title: '9:16 Vertical Reel Studio',
    description:
      'Generate structured 9:16 short-form video scripts, scene storyboards, voiceover cues, and WhatsApp keyword calls-to-action for Instagram Reels and YouTube Shorts.',
    metrics: [
      { label: 'Storyboard Draft', value: '10 sec' },
      { label: 'Aspect Format', value: '9:16 HD' },
      { label: 'Conversion Channel', value: 'WhatsApp' },
    ],
  },
  {
    id: 'sales',
    tabLabel: 'Sales & Ledger',
    kicker: 'Flagship Application 04',
    title: 'Unified Sales & UPI Ledger',
    description:
      'Reconcile Dynamic UPI QR collections, POS card swipes, net banking, and cash directly against CRM deal cards with instant XLSX exports and GST invoices.',
    metrics: [
      { label: 'Ledger Match', value: '100%' },
      { label: 'Sync Cadence', value: 'Real-Time' },
      { label: 'Accounting Export', value: 'XLSX / GST' },
    ],
  },
  {
    id: 'discovery',
    tabLabel: 'Territory Intel',
    kicker: 'Flagship Application 05',
    title: 'Live Prospect Territory Engine',
    description:
      'Search verified local businesses across all 36 Indian states and union territories with Google Maps Platform and push high-fit prospects straight into your CRM.',
    metrics: [
      { label: 'India Coverage', value: '36 States & UTs' },
      { label: 'Data Source', value: 'Google Places' },
      { label: 'CRM Handoff', value: '1-Click Queue' },
    ],
  },
];

export const VERTICAL_SOLUTIONS: VerticalSolution[] = [
  {
    id: 'fintech',
    sector: 'Fintech & Payment Gateways',
    title: 'Merchant Acquirers & POS Fleets',
    description:
      'Accelerate terminal deployment and merchant onboarding by mapping high-footfall commercial streets and organizing field agent territory routes.',
    highlights: [
      'Pincode and corridor territory clustering',
      'UPI and card readiness qualification workflow',
      'Automated WhatsApp KYC document collection',
    ],
    outcome: 'Shorter onboarding cycles across Tier-1 to Tier-3 cities',
  },
  {
    id: 'retail',
    sector: 'Retail, Salons & Lifestyle',
    title: 'Aakriti Studio & Multi-Outlet Retail',
    description:
      'Automate appointment confirmations, repeat visit reminders, and festival campaigns grounded strictly in your approved service menu and pricing.',
    highlights: [
      'WhatsApp appointment confirmation and rescheduling',
      'Grounded festival campaign copy from verified menus',
      'VIP customer lifetime spend and visit ledger',
    ],
    outcome: 'Higher repeat bookings without manual follow-up overhead',
  },
  {
    id: 'workforce',
    sector: 'Workforce & Field Operations',
    title: 'WhatsApp Attendance Management',
    description:
      'Run geo-verified employee check-ins, shift rosters, and leave approvals directly inside interactive Meta WhatsApp chat threads.',
    highlights: [
      'One-tap geo-verified shift check-in and check-out',
      'Manager leave approval flows inside WhatsApp',
      'Downloadable payroll-ready CSV attendance sheets',
    ],
    outcome: 'Zero extra app installs for distributed field teams',
  },
];

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    question: 'What makes GrowthOS different from traditional CRMs?',
    answer:
      'Traditional CRMs only track contacts you already have. GrowthOS unifies live geospatial merchant discovery with a visual Meta WhatsApp CRM, grounded Business Brain AI, and a synchronized UPI sales ledger in one workspace.',
  },
  {
    question: 'How does the Business Brain prevent AI hallucinations?',
    answer:
      'GrowthOS restricts AI generation to your verified company memory store—approved price lists, catalogs, and policies. When a question falls outside verified records, the system flags it for human review instead of fabricating details.',
  },
  {
    question: 'How does the new 3D Spatial Core connect to the Live Google Map?',
    answer:
      'The 3D Spatial Core visualizes the 7 connected GrowthOS modules alongside India’s major commercial territory hubs. Selecting a hub in the 3D viewport or bottom dock synchronizes the Live Territory Map below to run real-time Google Places discovery in that city.',
  },
  {
    question: 'How is multi-tenant data isolation and security enforced?',
    answer:
      'Each organization operates inside strict row-level database tenant boundaries with role-based access control, 10-minute inactivity auto-lock, Content Security Policy headers, and automated daily AES-256 encrypted backups.',
  },
  {
    question: 'Does GrowthOS integrate with UPI, PhonePe, Razorpay, and Meta WhatsApp?',
    answer:
      'Yes. GrowthOS supports official Meta Cloud WhatsApp messaging workflows alongside payment reconciliation adapters for Dynamic UPI QR, PhonePe, and Razorpay depending on your merchant account approvals.',
  },
];
