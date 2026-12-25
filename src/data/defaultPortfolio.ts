import heroPortraitImg from '../assets/images/hero_creator_portrait_1796713427104.jpg';
import fintechAtlasImg from '../assets/images/project_fintech_atlas_1796713427105.jpg';
import audioSynthesisImg from '../assets/images/project_audio_synthesis_1796713427829.jpg';
import architecturalMonographImg from '../assets/images/project_architectural_monograph_1796713429284.jpg';
import climateObservatoryImg from '../assets/images/project_climate_observatory_1796713429211.jpg';
import meridianSystemImg from '../assets/images/project_meridian_system_1796714907197.jpg';
import type { PortfolioData } from '../types/portfolio';

export const PRESET_IMAGES = [
  { label: 'Developer Portrait', url: heroPortraitImg },
  { label: 'Fintech Web App', url: fintechAtlasImg },
  { label: 'WebAudio Console', url: audioSynthesisImg },
  { label: 'Editorial Archive', url: architecturalMonographImg },
  { label: 'Telemetry Dashboard', url: climateObservatoryImg },
  { label: 'UI Component Library', url: meridianSystemImg },
] as const;

export const DEFAULT_PORTFOLIO: PortfolioData = {
  name: 'Prakash Chauhan',
  role: 'Full-Stack Web Developer & Frontend Architect',
  location: 'Bengaluru, India',
  availability:
    'Available for full-stack web builds, SaaS products & engineering advisory',
  headline: 'Engineering fast, scalable web applications built to last.',
  lead: 'I architect and ship production React, Next.js, TypeScript, and Node.js applications—turning complex business workflows, real-time APIs, and design systems into reliable software.',
  portraitUrl: heroPortraitImg,
  portraitCaption: 'Bengaluru, India — Full-Stack Web Developer',
  showPortrait: true,
  aiCharacterBehavior: 'moving',
  showAiCharacter: true,
  email: 'cp4472304@gmail.com',
  phone: '+91 98450 24190',
  aboutHeading: 'Clean architecture, fast runtime, measurable impact.',
  aboutParagraphs: [
    'Over the past seven years I have engineered production web applications across fintech, cloud platforms, and developer tools—owning everything from database schemas and REST/GraphQL APIs to accessible, responsive frontend interfaces.',
    'I treat Core Web Vitals, end-to-end TypeScript safety, and clean API boundaries as first-class product features, shipping maintainable codebases with automated testing and sub-second page loads.',
  ],
  capabilities: [
    {
      group: 'Frontend & Architecture',
      items: [
        'React, Next.js & TypeScript',
        'State & Real-Time UI Architecture',
        'Component Systems & WCAG A11y',
        'Core Web Vitals Optimization',
      ],
    },
    {
      group: 'Backend, Cloud & APIs',
      items: [
        'Node.js, Express & REST APIs',
        'PostgreSQL, Firestore & Redis',
        'Authentication & Cloud Security',
        'CI/CD, Docker & Vercel Deploys',
      ],
    },
  ],
  principles: [
    {
      number: '01.',
      title: 'Type-Safe End to End',
      description:
        'Shared TypeScript contracts between client and server catch integration bugs at compile time and keep fast-moving codebases predictable.',
    },
    {
      number: '02.',
      title: 'Performance by Default',
      description:
        'Lean bundle sizes, GPU-composited motion, edge caching, and indexed database queries deliver responsive experiences on every network.',
    },
    {
      number: '03.',
      title: 'Maintainable Engineering',
      description:
        'Readable modules, clear error boundaries, and automated verification ensure teams can ship new features confidently without regressions.',
    },
  ],
  metrics: [
    {
      id: 'm1',
      value: '7+ yrs',
      label: 'Web engineering',
      context: 'Shipping production React, Node & cloud apps',
    },
    {
      id: 'm2',
      value: '34',
      label: 'Production launches',
      context: 'SaaS platforms, APIs & developer tools',
    },
    {
      id: 'm3',
      value: '99.98%',
      label: 'Platform uptime',
      context: 'Across high-traffic client deployments',
    },
    {
      id: 'm4',
      value: '< 180ms',
      label: 'Median API & LCP',
      context: 'Core Web Vitals & edge-cached responses',
    },
  ],
  projectCategories: [
    'Product Design',
    'Design Systems',
    'Web Engineering',
    'Brand & Editorial',
  ],
  projects: [
    {
      id: 'kestrel-treasury',
      title: 'Kestrel Treasury',
      subtitle:
        'Real-time multi-currency liquidity platform built with React, TypeScript & Node.js',
      category: 'Web Engineering',
      year: '2026',
      client: 'Kestrel Financial',
      role: 'Lead Full-Stack Web Developer',
      duration: '16 weeks',
      teamSize: '6 engineers',
      imageUrl: fintechAtlasImg,
      visualType: 'photo',
      summary:
        'Engineered a keyboard-first treasury web application uniting live cash positioning, FX rate streams, and multi-sig approval workflows.',
      challenge:
        'Finance teams were reconciling 14 regional bank accounts across disconnected legacy tools and slow polling tables, taking nearly two hours each morning.',
      approach:
        'Built an event-driven Node.js aggregation API paired with virtualized React data tables, optimistic mutations, and strict role-based access control.',
      outcome:
        'Cut morning cash-reconciliation time from 110 minutes to 34 minutes while sustaining sub-150ms table filtering across 50,000+ ledger rows.',
      deliverables: [
        'React & TypeScript SPA',
        'Node.js Treasury API',
        'Virtualized Ledger Grid',
        'Role-Based Auth & Audit',
      ],
      languages: ['TypeScript', 'React', 'Node.js', 'SQL'],
      metrics: [
        { value: '-69%', label: 'Daily reconciliation time' },
        { value: '99.9%', label: 'API request reliability' },
        { value: '< 150ms', label: '50k-row grid filter speed' },
      ],
      liveUrl: 'https://example.com/kestrel',
      repoUrl: 'https://github.com',
    },
    {
      id: 'atelier-model-01',
      title: 'Atelier Model 01',
      subtitle:
        'Browser-based WebMIDI patch librarian and real-time WebAudio console',
      category: 'Web Engineering',
      year: '2025',
      client: 'Atelier Sound Labs',
      role: 'WebAudio & Hardware Companion Engineer',
      duration: '12 weeks',
      teamSize: '4 engineers',
      imageUrl: audioSynthesisImg,
      visualType: 'photo',
      summary:
        'Developed a browser-native WebMIDI companion web app and real-time 60fps canvas oscilloscope for a desktop hardware synthesizer.',
      challenge:
        'Musicians needed zero-install firmware updates, instant preset backups, and live waveform inspection directly from Chrome or Edge without native drivers.',
      approach:
        'Implemented a TypeScript SysEx binary protocol layer over the WebMIDI API, paired with IndexedDB offline patch storage and hardware-accelerated canvas rendering.',
      outcome:
        'Shipped across 4,500 hardware units with sub-second preset syncing and zero desktop installer friction.',
      deliverables: [
        'WebMIDI & SysEx SDK',
        '60fps Canvas Oscilloscope',
        'Offline IndexedDB Sync',
        'PWA Firmware Updater',
      ],
      languages: ['TypeScript', 'JavaScript', 'HTML/CSS', 'WebMIDI'],
      metrics: [
        { value: '4,500', label: 'Connected hardware units' },
        { value: '60 fps', label: 'Live waveform rendering' },
        { value: '< 1.2s', label: 'Preset sync over WebMIDI' },
      ],
      repoUrl: 'https://github.com',
    },
    {
      id: 'nordic-form-archive',
      title: 'Nordic Form Archive',
      subtitle:
        'High-resolution archival web platform with instant search and deep-zoom viewer',
      category: 'Brand & Editorial',
      year: '2025',
      client: 'Stiftelsen Form Archive',
      role: 'Lead Frontend Developer',
      duration: '10 weeks',
      teamSize: '3 people',
      imageUrl: architecturalMonographImg,
      visualType: 'photo',
      summary:
        'Built an edge-cached archival web application indexing 1,240 architectural plates with tiled deep-zoom inspection and instant client-side filtering.',
      challenge:
        'High-resolution architectural scans lived inside heavy multi-hundred-megabyte PDFs that stalled mobile browsers and could not be indexed by search engines.',
      approach:
        'Pre-generated tiled image pyramids served via CDN, built a keyboard-accessible deep-zoom viewport, and added structured metadata indexing for sub-40ms search.',
      outcome:
        'Achieved 99 Lighthouse performance scores and raised average online reader session time to 8 minutes 40 seconds.',
      deliverables: [
        'Static & Edge Web App',
        'Tiled Deep-Zoom Viewer',
        'Full-Text Search Index',
        'Accessible Reader Controls',
      ],
      languages: ['TypeScript', 'React', 'Next.js', 'HTML/CSS'],
      metrics: [
        { value: '99/100', label: 'Lighthouse performance score' },
        { value: '8m 40s', label: 'Average reader session' },
        { value: '1,240', label: 'Indexed high-res plates' },
      ],
      repoUrl: 'https://github.com',
    },
    {
      id: 'pelagic-observatory',
      title: 'Pelagic Observatory',
      subtitle:
        'Live marine telemetry web dashboard streaming sensor feeds & interactive maps',
      category: 'Product Design',
      year: '2024',
      client: 'North Coast Marine Institute',
      role: 'Full-Stack Web Developer',
      duration: '14 weeks',
      teamSize: '5 people',
      imageUrl: climateObservatoryImg,
      visualType: 'photo',
      summary:
        'Engineered a real-time ocean telemetry web platform correlating offshore buoy WebSocket streams with interactive bathymetric map layers.',
      challenge:
        'Researchers relied on manual CSV exports and three disconnected desktop tools to inspect wave anomalies and publish quarterly climate charts.',
      approach:
        'Created a time-series aggregation API with synchronized multi-chart zoom controls and deterministic server-side SVG chart exports.',
      outcome:
        'Adopted by 240+ marine researchers across six coastal stations, cutting report data preparation time by 54%.',
      deliverables: [
        'WebSocket Telemetry API',
        'Synchronized Time-Series UI',
        'Interactive GeoJSON Layers',
        'Automated SVG Export Route',
      ],
      languages: ['TypeScript', 'React', 'Node.js', 'SQL'],
      metrics: [
        { value: '240+', label: 'Active marine researchers' },
        { value: '-54%', label: 'Report prep duration' },
        { value: 'AA+', label: 'WCAG accessible scales' },
      ],
      repoUrl: 'https://github.com',
    },
    {
      id: 'meridian-design-system',
      title: 'Meridian UI Architecture',
      subtitle:
        'Multi-brand React component library & accessible design token pipeline',
      category: 'Design Systems',
      year: '2024',
      client: 'Verve Cloud Platforms',
      role: 'Frontend Systems Engineer',
      duration: '20 weeks',
      teamSize: '5 engineers',
      imageUrl: meridianSystemImg,
      visualType: 'photo',
      summary:
        'Architected a themeable React component library and design token pipeline serving six product squads.',
      challenge:
        'Six separate product teams were maintaining fragmented UI primitives with duplicated CSS and keyboard accessibility regressions.',
      approach:
        'Built accessible React primitives with automated WCAG validation, CSS custom-property tokens, and tree-shakeable ESM bundles.',
      outcome:
        'Adopted across all six squads, cutting UI bundle size by 34% and eliminating runtime component regressions.',
      deliverables: [
        'Design Token Pipeline',
        'Accessible React Primitives',
        'Visual Regression Suite',
        'Interactive Documentation',
      ],
      languages: ['TypeScript', 'React', 'Tailwind CSS', 'HTML/CSS'],
      metrics: [
        { value: '-34%', label: 'UI bundle size reduction' },
        { value: '6 squads', label: 'Product teams onboarded' },
        { value: 'WCAG AA', label: 'Accessibility compliance' },
      ],
      repoUrl: 'https://github.com',
    },
  ],
  education: [
    {
      id: 'edu-1',
      level: 'College / University',
      institution: 'National Institute of Technology',
      degree: 'B.Tech in Computer Science & Engineering',
      period: '2015 — 2019',
      location: 'India',
      grade: '8.9 CGPA',
      highlights:
        'Focused on web architectures, distributed systems, database engineering, and modern JavaScript runtimes; graduated with Distinction.',
    },
    {
      id: 'edu-2',
      level: 'School',
      institution: 'National Public School, Indiranagar',
      degree: 'Higher Secondary (Class XII) — Science & Computer Science',
      period: '2013 — 2015',
      location: 'Bengaluru, India',
      grade: '95.4%',
      highlights:
        'School Computer Club President; built inter-school web applications and competitive programming showcases.',
    },
  ],
  certificates: [
    {
      id: 'cert-1',
      title: 'Meta Full-Stack Web Developer Certificate',
      issuer: 'Meta / Coursera',
      year: '2024',
      credentialId: 'meta-fs-9482',
      credentialUrl: 'https://coursera.org',
    },
    {
      id: 'cert-2',
      title: 'Frontend Architecture & TypeScript Systems',
      issuer: 'Frontend Masters',
      year: '2023',
      credentialId: 'fm-ts-2023-41',
      credentialUrl: 'https://frontendmasters.com',
    },
    {
      id: 'cert-3',
      title: 'AWS Certified Cloud Practitioner',
      issuer: 'Amazon Web Services',
      year: '2023',
      credentialId: 'aws-ccp-7721',
      credentialUrl: 'https://aws.amazon.com/certification',
    },
  ],
  experienceHeading:
    'Building real-world web apps through internships & projects.',
  experience: [
    {
      id: 'exp-1',
      period: '2024 — Present',
      role: 'Senior Full-Stack Web Developer',
      company: 'Kestrel Financial',
      location: 'Bengaluru / Remote',
      impact:
        'Architected real-time treasury web applications, Node.js APIs, and shared TypeScript frontend packages.',
    },
    {
      id: 'exp-2',
      period: '2021 — 2024',
      role: 'Frontend Systems Engineer',
      company: 'Verve Cloud Platforms',
      location: 'Bengaluru',
      impact:
        'Built Meridian UI across six product squads, cutting bundle size by 34% and eliminating runtime UI regressions.',
    },
    {
      id: 'exp-3',
      period: '2019 — 2021',
      role: 'Web Developer',
      company: 'Studio Kora',
      location: 'Mumbai',
      impact:
        'Developed responsive React & Next.js web platforms, REST backends, and high-performance client portals.',
    },
  ],
  testimonial: {
    quote:
      'Before Prakash joined, our treasury analysts spent two hours every morning reconciling accounts across slow, fragmented legacy pages. He re-architected the frontend in React and built the real-time Node.js API layer—cutting daily reconciliation time by two-thirds within one quarter.',
    author: 'Rohan Deshmukh',
    role: 'VP of Engineering',
    organization: 'Kestrel Financial',
  },
  socials: {
    github: 'https://github.com',
    linkedin: 'https://linkedin.com',
    dribbble: 'https://dribbble.com',
    twitter: 'https://x.com',
  },
  customLinks: [
    {
      id: 'link-1',
      label: 'Resume / CV',
      url: 'https://prakashchauhan.studio/resume',
    },
    {
      id: 'link-2',
      label: 'GitHub Repositories',
      url: 'https://github.com',
    },
  ],
};
