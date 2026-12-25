import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  LogOut,
  Moon,
  Move,
  Pin,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_PROJECT_CATEGORIES,
  type AnimatedThemeId,
  type CertificateItem,
  type CustomLinkItem,
  type EducationItem,
  type EducationLevel,
  type ExperienceItem,
  type PortfolioData,
  type PortfolioProject,
  type ProjectCategory,
} from '../types/portfolio';
import { DEFAULT_PORTFOLIO, PRESET_IMAGES } from '../data/defaultPortfolio';
import { ANIMATED_THEME_LIST, ANIMATED_THEMES } from '../data/animatedThemes';
import { readAndCompressImage } from '../utils/imageUpload';
import { downloadShareThumbnail } from '../utils/ogThumbnail';

export type ThemeMode = 'light' | 'dark';

export type EditorTab =
  | 'profile'
  | 'about'
  | 'projects'
  | 'education'
  | 'certificates'
  | 'career'
  | 'links'
  | 'backup';

export type CloudSyncStatus = 'idle' | 'saving' | 'saved' | 'error' | 'invalid';

interface CustomizeDrawerProps {
  isOpen: boolean;
  initialTab?: EditorTab;
  autoOpenCreator?: boolean;
  focusProjectId?: string | null;
  onClose: () => void;
  data: PortfolioData;
  onChange: (next: PortfolioData) => void;
  onReset: () => void;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  animatedTheme: AnimatedThemeId;
  onAnimatedThemeChange: (next: AnimatedThemeId) => void;
  themeMotion: boolean;
  onThemeMotionChange: (next: boolean) => void;
  showCharacter: boolean;
  onShowCharacterChange: (next: boolean) => void;
  ownerEmail?: string | null;
  onSignOut?: () => void;
  cloudSyncStatus?: CloudSyncStatus;
  cloudSyncError?: string | null;
  cloudSeeded?: boolean;
  onSaveNow?: () => void;
}

const EDUCATION_LEVELS: EducationLevel[] = [
  'College / University',
  'School',
  'Diploma / Bootcamp',
];

const LANGUAGE_SUGGESTIONS = [
  'TypeScript',
  'JavaScript',
  'React',
  'Next.js',
  'Node.js',
  'Python',
  'SQL',
  'HTML/CSS',
  'Tailwind CSS',
  'Go',
  'Java',
  'WebMIDI',
];

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'about', label: 'About & Tech' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'career', label: 'Experience' },
  { id: 'links', label: 'Links' },
  { id: 'backup', label: 'Backup' },
];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors';

const COMPACT_INPUT_CLASS =
  'px-3 py-2 text-sm bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors';

export const CustomizeDrawer: React.FC<CustomizeDrawerProps> = ({
  isOpen,
  initialTab = 'profile',
  autoOpenCreator = false,
  focusProjectId = null,
  onClose,
  data,
  onChange,
  onReset,
  theme,
  onThemeChange,
  animatedTheme,
  onAnimatedThemeChange,
  themeMotion,
  onThemeMotionChange,
  showCharacter,
  onShowCharacterChange,
  ownerEmail,
  onSignOut,
  cloudSyncStatus = 'idle',
  cloudSyncError = null,
  cloudSeeded = true,
  onSaveNow,
}) => {
  const configuredCategories =
    data.projectCategories && data.projectCategories.length > 0
      ? data.projectCategories
      : [...DEFAULT_PROJECT_CATEGORIES];
  const categories: string[] = [];
  const seenCats = new Set<string>();
  for (const cat of configuredCategories) {
    const trimmed = cat.trim();
    if (trimmed && !seenCats.has(trimmed.toLowerCase())) {
      seenCats.add(trimmed.toLowerCase());
      categories.push(trimmed);
    }
  }
  for (const proj of data.projects) {
    const trimmed = proj.category.trim();
    if (trimmed && !seenCats.has(trimmed.toLowerCase())) {
      seenCats.add(trimmed.toLowerCase());
      categories.push(trimmed);
    }
  }
  if (categories.length === 0) {
    categories.push(...DEFAULT_PROJECT_CATEGORIES);
  }

  const [activeTab, setActiveTab] = useState<EditorTab>(initialTab);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [downloadingThumb, setDownloadingThumb] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [newScopeInput, setNewScopeInput] = useState('');

  // Quick-add creator states for Projects, Education, Certificates, Custom Links
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectSubtitle, setNewProjectSubtitle] = useState('');
  const [newProjectCategory, setNewProjectCategory] = useState<ProjectCategory>(
    categories[0] ?? 'Web Engineering'
  );
  const [newProjectYear, setNewProjectYear] = useState(
    String(new Date().getFullYear())
  );
  const [newProjectClient, setNewProjectClient] = useState('');
  const [newProjectDuration, setNewProjectDuration] = useState('');
  const [newProjectTeamSize, setNewProjectTeamSize] = useState('');
  const [newProjectLiveUrl, setNewProjectLiveUrl] = useState('');
  const [newProjectRepoUrl, setNewProjectRepoUrl] = useState('');
  const [newProjectImageUrl, setNewProjectImageUrl] = useState('');
  const [newProjectGallery, setNewProjectGallery] = useState<string[]>([]);
  const [newProjectLanguages, setNewProjectLanguages] = useState<string>('');
  const [newProjectSummary, setNewProjectSummary] = useState('');

  const [showNewEducationForm, setShowNewEducationForm] = useState(false);
  const [newEduLevel, setNewEduLevel] =
    useState<EducationLevel>('College / University');
  const [newEduInstitution, setNewEduInstitution] = useState('');
  const [newEduDegree, setNewEduDegree] = useState('');
  const [newEduPeriod, setNewEduPeriod] = useState('');
  const [newEduLocation, setNewEduLocation] = useState('');
  const [newEduGrade, setNewEduGrade] = useState('');
  const [newEduHighlights, setNewEduHighlights] = useState('');

  const [showNewCertForm, setShowNewCertForm] = useState(false);
  const [newCertTitle, setNewCertTitle] = useState('');
  const [newCertIssuer, setNewCertIssuer] = useState('');
  const [newCertYear, setNewCertYear] = useState(
    String(new Date().getFullYear())
  );
  const [newCertCredentialId, setNewCertCredentialId] = useState('');
  const [newCertUrl, setNewCertUrl] = useState('');
  const [newCertImageUrl, setNewCertImageUrl] = useState('');

  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);
  const projectCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setShowNewProjectForm(autoOpenCreator && initialTab === 'projects');
    setShowNewEducationForm(autoOpenCreator && initialTab === 'education');
    setShowNewCertForm(autoOpenCreator && initialTab === 'certificates');
    if (focusProjectId && initialTab === 'projects') {
      setExpandedProjectId(focusProjectId);
      window.setTimeout(() => {
        projectCardRefs.current[focusProjectId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 120);
    }
  }, [isOpen, initialTab, autoOpenCreator, focusProjectId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateField = <K extends keyof PortfolioData>(
    field: K,
    value: PortfolioData[K]
  ) => {
    onChange({ ...data, [field]: value });
  };

  const handleImageUpload = async (
    file: File | undefined,
    onLoaded: (dataUrl: string) => void
  ) => {
    if (!file) return;
    setUploadNotice(null);
    try {
      const optimized = await readAndCompressImage(file);
      onLoaded(optimized);
    } catch {
      setUploadNotice('Could not read that image file. Try a JPG, PNG, or WebP.');
    }
  };

  const handleMultiImageUpload = async (
    files: FileList | null,
    onLoaded: (urls: string[]) => void
  ) => {
    if (!files || files.length === 0) return;
    setUploadNotice(null);
    try {
      const loaded = await Promise.all(
        Array.from(files)
          .slice(0, 4)
          .map((f) => readAndCompressImage(f, 840, 0.68))
      );
      onLoaded(loaded);
    } catch {
      setUploadNotice('One or more images could not be processed.');
    }
  };

  // --- Projects ---
  const handleCreateProject = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newProjectTitle.trim()) return;
    const summaryText =
      newProjectSummary.trim() ||
      newProjectSubtitle.trim() ||
      'Custom project added directly to this portfolio.';

    const created: PortfolioProject = {
      id: `project-${Date.now()}`,
      title: newProjectTitle.trim(),
      subtitle:
        newProjectSubtitle.trim() ||
        'Designed and built to deliver measurable user impact.',
      category: newProjectCategory,
      year: newProjectYear.trim() || String(new Date().getFullYear()),
      client: newProjectClient.trim() || 'Personal Project',
      role: data.role || 'Creator',
      duration: newProjectDuration.trim() || '8 weeks',
      teamSize: newProjectTeamSize.trim() || undefined,
      imageUrl: newProjectImageUrl.trim() || PRESET_IMAGES[1].url,
      galleryImages: newProjectGallery,
      visualType: 'photo',
      summary: summaryText,
      challenge: summaryText,
      approach:
        'Scoped user requirements, designed the interface architecture, and shipped production code.',
      outcome: 'Delivered a responsive, accessible release ready for real users.',
      deliverables: [newProjectCategory, 'Production Release'],
      languages: newProjectLanguages
        .split(',')
        .map((lang) => lang.trim())
        .filter(Boolean),
      metrics: [],
      liveUrl: newProjectLiveUrl.trim() || undefined,
      repoUrl: newProjectRepoUrl.trim() || undefined,
    };

    onChange({ ...data, projects: [created, ...data.projects] });
    setNewProjectTitle('');
    setNewProjectSubtitle('');
    setNewProjectClient('');
    setNewProjectDuration('');
    setNewProjectTeamSize('');
    setNewProjectLiveUrl('');
    setNewProjectRepoUrl('');
    setNewProjectImageUrl('');
    setNewProjectGallery([]);
    setNewProjectLanguages('');
    setNewProjectSummary('');
    setShowNewProjectForm(false);
    setExpandedProjectId(created.id);
  };

  const toggleNewProjectLanguage = (lang: string) => {
    const current = newProjectLanguages
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const exists = current.some(
      (item) => item.toLowerCase() === lang.toLowerCase()
    );
    const next = exists
      ? current.filter((item) => item.toLowerCase() !== lang.toLowerCase())
      : [...current, lang];
    setNewProjectLanguages(next.join(', '));
  };

  const toggleProjectLanguage = (project: PortfolioProject, lang: string) => {
    const current = project.languages ?? [];
    const exists = current.some(
      (item) => item.toLowerCase() === lang.toLowerCase()
    );
    const next = exists
      ? current.filter((item) => item.toLowerCase() !== lang.toLowerCase())
      : [...current, lang];
    updateProject(project.id, { languages: next });
  };

  const updateProject = (id: string, patch: Partial<PortfolioProject>) => {
    onChange({
      ...data,
      projects: data.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const removeProject = (id: string) => {
    if (data.projects.length <= 1) return;
    onChange({
      ...data,
      projects: data.projects.filter((p) => p.id !== id),
    });
  };

  // --- Engagement Scopes / Project Categories ---
  const handleAddScope = () => {
    const trimmed = newScopeInput.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setNewScopeInput('');
      return;
    }
    const nextCategories = [...categories, trimmed];
    onChange({
      ...data,
      projectCategories: nextCategories,
    });
    setNewProjectCategory(trimmed);
    setNewScopeInput('');
  };

  const handleRenameScope = (index: number, nextName: string) => {
    const prevName = categories[index];
    const nextCategories = [...categories];
    nextCategories[index] = nextName;
    const trimmedNext = nextName.trim();
    const updatedProjects =
      prevName && trimmedNext
        ? data.projects.map((p) =>
            p.category === prevName ? { ...p, category: trimmedNext } : p
          )
        : data.projects;
    onChange({
      ...data,
      projectCategories: nextCategories,
      projects: updatedProjects,
    });
  };

  const handleRemoveScope = (index: number) => {
    if (categories.length <= 1) return;
    const removed = categories[index];
    const nextCategories = categories.filter((_, i) => i !== index);
    const fallback = nextCategories[0] ?? 'Product Design';
    const updatedProjects = data.projects.map((p) =>
      p.category === removed ? { ...p, category: fallback } : p
    );
    onChange({
      ...data,
      projectCategories: nextCategories,
      projects: updatedProjects,
    });
    if (newProjectCategory === removed) {
      setNewProjectCategory(fallback);
    }
  };

  // --- Education (School & College) ---
  const handleCreateEducation = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newEduInstitution.trim() || !newEduDegree.trim()) return;
    const created: EducationItem = {
      id: `edu-${Date.now()}`,
      level: newEduLevel,
      institution: newEduInstitution.trim(),
      degree: newEduDegree.trim(),
      period: newEduPeriod.trim() || String(new Date().getFullYear()),
      location: newEduLocation.trim(),
      grade: newEduGrade.trim() || undefined,
      highlights: newEduHighlights.trim() || undefined,
    };
    onChange({ ...data, education: [created, ...data.education] });
    setNewEduInstitution('');
    setNewEduDegree('');
    setNewEduPeriod('');
    setNewEduLocation('');
    setNewEduGrade('');
    setNewEduHighlights('');
    setShowNewEducationForm(false);
  };

  const updateEducation = (id: string, patch: Partial<EducationItem>) => {
    onChange({
      ...data,
      education: data.education.map((edu) =>
        edu.id === id ? { ...edu, ...patch } : edu
      ),
    });
  };

  const removeEducation = (id: string) => {
    onChange({
      ...data,
      education: data.education.filter((edu) => edu.id !== id),
    });
  };

  // --- Certificates ---
  const handleCreateCertificate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newCertTitle.trim() || !newCertIssuer.trim()) return;
    const created: CertificateItem = {
      id: `cert-${Date.now()}`,
      title: newCertTitle.trim(),
      issuer: newCertIssuer.trim(),
      year: newCertYear.trim() || String(new Date().getFullYear()),
      credentialId: newCertCredentialId.trim() || undefined,
      credentialUrl: newCertUrl.trim() || undefined,
      imageUrl: newCertImageUrl.trim() || undefined,
    };
    onChange({ ...data, certificates: [created, ...data.certificates] });
    setNewCertTitle('');
    setNewCertIssuer('');
    setNewCertCredentialId('');
    setNewCertUrl('');
    setNewCertImageUrl('');
    setShowNewCertForm(false);
  };

  const updateCertificate = (id: string, patch: Partial<CertificateItem>) => {
    onChange({
      ...data,
      certificates: data.certificates.map((cert) =>
        cert.id === id ? { ...cert, ...patch } : cert
      ),
    });
  };

  const removeCertificate = (id: string) => {
    onChange({
      ...data,
      certificates: data.certificates.filter((cert) => cert.id !== id),
    });
  };

  // --- Experience ---
  const updateExperience = (id: string, patch: Partial<ExperienceItem>) => {
    onChange({
      ...data,
      experience: data.experience.map((exp) =>
        exp.id === id ? { ...exp, ...patch } : exp
      ),
    });
  };

  const addExperience = () => {
    const nextItem: ExperienceItem = {
      id: `exp-${Date.now()}`,
      period: `${new Date().getFullYear()} — Present`,
      role: 'Full-Stack Web Developer',
      company: 'Company Name',
      location: 'Remote',
      impact: 'Architected production web applications, REST APIs, and accessible frontend interfaces.',
    };
    onChange({ ...data, experience: [nextItem, ...data.experience] });
  };

  const removeExperience = (id: string) => {
    onChange({
      ...data,
      experience: data.experience.filter((e) => e.id !== id),
    });
  };

  // --- Custom Links ---
  const handleAddCustomLink = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newLinkLabel.trim() || !newLinkUrl.trim()) return;
    const normalizedUrl = /^https?:\/\/|^mailto:|^tel:/i.test(newLinkUrl.trim())
      ? newLinkUrl.trim()
      : `https://${newLinkUrl.trim()}`;
    const created: CustomLinkItem = {
      id: `link-${Date.now()}`,
      label: newLinkLabel.trim(),
      url: normalizedUrl,
    };
    onChange({ ...data, customLinks: [...data.customLinks, created] });
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const updateCustomLink = (id: string, patch: Partial<CustomLinkItem>) => {
    onChange({
      ...data,
      customLinks: data.customLinks.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const removeCustomLink = (id: string) => {
    onChange({
      ...data,
      customLinks: data.customLinks.filter((item) => item.id !== id),
    });
  };

  // --- Export / Import ---
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.name.toLowerCase().replace(/\s+/g, '-')}-portfolio.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccess(false);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<PortfolioData>;
        if (!parsed.name || !Array.isArray(parsed.projects)) {
          throw new Error('File does not match portfolio format.');
        }
        onChange({
          ...DEFAULT_PORTFOLIO,
          ...parsed,
          phone: parsed.phone ?? DEFAULT_PORTFOLIO.phone,
          education: Array.isArray(parsed.education)
            ? parsed.education
            : DEFAULT_PORTFOLIO.education,
          certificates: Array.isArray(parsed.certificates)
            ? parsed.certificates
            : DEFAULT_PORTFOLIO.certificates,
          customLinks: Array.isArray(parsed.customLinks)
            ? parsed.customLinks
            : DEFAULT_PORTFOLIO.customLinks,
        });
        setImportSuccess(true);
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'Unable to read JSON file.'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Portfolio"
      className="fixed inset-0 z-50 flex justify-end bg-[#111214]/45 dark:bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 h-full border-l border-zinc-200 dark:border-zinc-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#111214] dark:text-zinc-100">
              Customize Portfolio
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {ownerEmail
                ? `Owner verified (${ownerEmail}) — changes sync to live site.`
                : 'Add projects, photos, school & college, certificates, phone & links.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out of owner editing"
                className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!cloudSeeded && onSaveNow && (
          <div className="px-6 py-2.5 bg-blue-50 dark:bg-blue-950/30 border-b border-blue-200 dark:border-blue-900/60 flex items-center justify-between gap-3 text-xs shrink-0">
            <span className="text-blue-900 dark:text-blue-200">
              Publish your current portfolio to Firebase so all live visitors see it.
            </span>
            <button
              type="button"
              onClick={onSaveNow}
              disabled={cloudSyncStatus === 'saving'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] text-white font-medium hover:bg-[#1D4ED8] transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{cloudSyncStatus === 'saving' ? 'Publishing...' : 'Publish Live'}</span>
            </button>
          </div>
        )}

        {/* Compact Appearance & Character Controls */}
        <div className="px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#121317]">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Theme
            </span>
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#121317] text-zinc-100 shadow-xs border border-zinc-700/80'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                }`}
              >
                <Moon className="w-3 h-3" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                4K AI Bot
              </span>
              <div
                role="group"
                aria-label="4K AI partner visibility"
                className="inline-flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => {
                    updateField('showAiCharacter', true);
                    onShowCharacterChange(true);
                  }}
                  aria-pressed={data.showAiCharacter !== false && showCharacter}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    data.showAiCharacter !== false && showCharacter
                      ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs dark:border dark:border-zinc-700/80'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  On
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateField('showAiCharacter', false);
                    onShowCharacterChange(false);
                  }}
                  aria-pressed={data.showAiCharacter === false || !showCharacter}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    data.showAiCharacter === false || !showCharacter
                      ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs dark:border dark:border-zinc-700/80'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  Off
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Mode
              </span>
              <div
                role="group"
                aria-label="4K AI partner movement mode"
                className="inline-flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => updateField('aiCharacterBehavior', 'moving')}
                  aria-pressed={(data.aiCharacterBehavior ?? 'moving') === 'moving'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    (data.aiCharacterBehavior ?? 'moving') === 'moving'
                      ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs dark:border dark:border-zinc-700/80'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  <Move className="w-3 h-3" />
                  <span>Moving</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateField('aiCharacterBehavior', 'fixed')}
                  aria-pressed={data.aiCharacterBehavior === 'fixed'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    data.aiCharacterBehavior === 'fixed'
                      ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs dark:border dark:border-zinc-700/80'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>Fixed</span>
                </button>
              </div>
            </div>
          </div>

          {/* Animated Theme Swatches + Motion Switch */}
          <div className="w-full pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mr-1">
                Animated Theme
              </span>
              {ANIMATED_THEME_LIST.map((preset) => {
                const isSelected = preset.id === animatedTheme;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAnimatedThemeChange(preset.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-100 dark:bg-zinc-900 text-[#111214] dark:text-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${preset.swatchClass}`}
                    />
                    <span>
                      {preset.group === 'anime'
                        ? preset.label.split(' · ')[0]
                        : preset.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => onThemeMotionChange(true)}
                aria-pressed={themeMotion}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  themeMotion
                    ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => onThemeMotionChange(false)}
                aria-pressed={!themeMotion}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  !themeMotion
                    ? 'bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Still
              </button>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-6 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] shrink-0 overflow-x-auto">
          <div className="inline-flex sm:flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 rounded-lg min-w-full">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#1B1D24] text-[#111214] dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {uploadNotice && (
          <div className="px-6 py-2 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 border-b border-red-200 dark:border-red-900/60">
            {uploadNotice}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* ================= PROFILE TAB ================= */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Full Name
                  </span>
                  <input
                    type="text"
                    value={data.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Role / Title
                  </span>
                  <input
                    type="text"
                    value={data.role}
                    onChange={(e) => updateField('role', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Location
                  </span>
                  <input
                    type="text"
                    value={data.location}
                    onChange={(e) => updateField('location', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Mobile Number
                  </span>
                  <input
                    type="tel"
                    value={data.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Email
                  </span>
                  <input
                    type="email"
                    value={data.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Hero Headline
                </span>
                <input
                  type="text"
                  value={data.headline}
                  onChange={(e) => updateField('headline', e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Hero Introduction
                </span>
                <textarea
                  rows={3}
                  value={data.lead}
                  onChange={(e) => updateField('lead', e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Availability Note
                </span>
                <input
                  type="text"
                  value={data.availability}
                  onChange={(e) => updateField('availability', e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              {/* Portrait Photo Upload + Visibility Toggle + URL + Preview */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                      Profile Photo / Portrait
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {data.showPortrait !== false
                        ? 'Shown on portfolio to clients & visitors'
                        : 'Hidden from clients & visitors'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateField('showPortrait', data.showPortrait === false)
                      }
                      aria-pressed={data.showPortrait !== false}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        data.showPortrait !== false
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
                          : 'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-200'
                      }`}
                    >
                      {data.showPortrait !== false ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Visible on Site</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hidden on Site</span>
                        </>
                      )}
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#111214] dark:hover:text-zinc-100 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(e.target.files?.[0], (url) =>
                            updateField('portraitUrl', url)
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {data.portraitUrl && (
                    <div className="relative shrink-0">
                      <img
                        src={data.portraitUrl}
                        alt="Portrait preview"
                        referrerPolicy="no-referrer"
                        className={`w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800 transition-opacity ${
                          data.showPortrait === false ? 'opacity-40 grayscale' : ''
                        }`}
                      />
                    </div>
                  )}
                  <div className="flex-1 space-y-2">
                    <input
                      type="url"
                      value={data.portraitUrl.startsWith('data:') ? '' : data.portraitUrl}
                      onChange={(e) => updateField('portraitUrl', e.target.value)}
                      placeholder="Or paste an image URL..."
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />
                    <input
                      type="text"
                      value={data.portraitCaption}
                      onChange={(e) =>
                        updateField('portraitCaption', e.target.value)
                      }
                      placeholder="Portrait caption"
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />
                  </div>
                </div>
              </div>

              {/* 4K AI Partner Character (Auth-Gated Live Controls) */}
              {(() => {
                const activePreset = ANIMATED_THEMES[animatedTheme];
                const isBotVisible =
                  data.showAiCharacter !== false && showCharacter;
                const behavior = data.aiCharacterBehavior ?? 'moving';
                return (
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                          4K AI Partner Character
                        </span>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {behavior === 'moving'
                            ? 'Moving: smoothly follows cursor & gazes in 3D'
                            : 'Fixed: pinned at bottom-right corner with 3D gaze'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const nextVisible = !isBotVisible;
                          updateField('showAiCharacter', nextVisible);
                          onShowCharacterChange(nextVisible);
                        }}
                        aria-pressed={isBotVisible}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          isBotVisible
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
                            : 'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-200'
                        }`}
                      >
                        {isBotVisible ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible on Site</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hidden on Site</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
                      <div className="flex items-center gap-3 min-w-0">
                        {activePreset?.partnerImage ? (
                          <img
                            src={activePreset.partnerImage}
                            alt={activePreset.partnerName || '4K AI Partner'}
                            className={`w-12 h-12 rounded-xl object-cover object-top border border-zinc-200 dark:border-zinc-700 shrink-0 ${
                              !isBotVisible ? 'opacity-40 grayscale' : ''
                            }`}
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-zinc-200/80 dark:bg-zinc-800 flex items-center justify-center text-xs font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">
                            AI
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#111214] dark:text-zinc-100 truncate">
                            {activePreset?.partnerName || 'Studio Companion AI'}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {activePreset?.partnerRole ||
                              'Switch to an Anime theme above for 4K partner'}
                          </div>
                        </div>
                      </div>

                      <div
                        role="group"
                        aria-label="Choose Moving or Fixed 4K AI behavior"
                        className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-800 rounded-lg"
                      >
                        <button
                          type="button"
                          onClick={() => updateField('aiCharacterBehavior', 'moving')}
                          aria-pressed={behavior === 'moving'}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            behavior === 'moving'
                              ? 'bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                          }`}
                        >
                          <Move className="w-3.5 h-3.5" />
                          <span>Moving</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateField('aiCharacterBehavior', 'fixed')}
                          aria-pressed={behavior === 'fixed'}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            behavior === 'fixed'
                              ? 'bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>Fixed</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Metrics */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Key Proof Metrics
                </span>
                <div className="space-y-3">
                  {data.metrics.map((metric, idx) => (
                    <div
                      key={metric.id}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={metric.value}
                        onChange={(e) => {
                          const next = [...data.metrics];
                          next[idx] = { ...metric, value: e.target.value };
                          updateField('metrics', next);
                        }}
                        placeholder="Value"
                        className={`col-span-3 ${COMPACT_INPUT_CLASS} font-mono`}
                      />
                      <input
                        type="text"
                        value={metric.label}
                        onChange={(e) => {
                          const next = [...data.metrics];
                          next[idx] = { ...metric, label: e.target.value };
                          updateField('metrics', next);
                        }}
                        placeholder="Label"
                        className={`col-span-4 ${COMPACT_INPUT_CLASS}`}
                      />
                      <input
                        type="text"
                        value={metric.context}
                        onChange={(e) => {
                          const next = [...data.metrics];
                          next[idx] = { ...metric, context: e.target.value };
                          updateField('metrics', next);
                        }}
                        placeholder="Context"
                        className={`col-span-5 ${COMPACT_INPUT_CLASS}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= ABOUT & TECH (FRONTEND / BACKEND / APPROACH) TAB ================= */}
          {activeTab === 'about' && (
            <div className="space-y-6">
              {/* About Heading & Story */}
              <div className="space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                    About Heading &amp; Narrative
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Edit your headline and story shown in the About &amp; Approach section.
                  </p>
                </div>
                <input
                  type="text"
                  value={data.aboutHeading}
                  onChange={(e) => updateField('aboutHeading', e.target.value)}
                  placeholder="About section heading"
                  className={INPUT_CLASS}
                />
                <textarea
                  rows={4}
                  value={data.aboutParagraphs.join('\n\n')}
                  onChange={(e) =>
                    updateField(
                      'aboutParagraphs',
                      e.target.value
                        .split(/\n{2,}/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                    )
                  }
                  placeholder="Separate paragraphs with a blank line..."
                  className={INPUT_CLASS}
                />
              </div>

              {/* Frontend & Backend Capabilities */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                      Frontend &amp; Backend Stack
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Edit your Frontend, Backend, Cloud, or custom skill groups (comma-separated).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateField('capabilities', [
                        ...data.capabilities,
                        {
                          group: 'New Stack Group',
                          items: ['TypeScript', 'REST APIs'],
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Group</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {data.capabilities.map((cap, idx) => (
                    <div
                      key={`cap-group-${idx}`}
                      className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cap.group}
                          onChange={(e) => {
                            const next = [...data.capabilities];
                            next[idx] = { ...cap, group: e.target.value };
                            updateField('capabilities', next);
                          }}
                          placeholder="Group name (e.g. Frontend, Backend)"
                          className={`flex-1 min-w-0 ${COMPACT_INPUT_CLASS} font-medium`}
                        />
                        {data.capabilities.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'capabilities',
                                data.capabilities.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label={`Remove ${cap.group}`}
                            className="p-1.5 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={cap.items.join(', ')}
                        onChange={(e) => {
                          const next = [...data.capabilities];
                          next[idx] = {
                            ...cap,
                            items: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          updateField('capabilities', next);
                        }}
                        placeholder="Comma-separated skills (e.g. React, Next.js, Node.js, PostgreSQL)"
                        className={`w-full ${COMPACT_INPUT_CLASS}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Approach Principles */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                      Engineering Approach &amp; Principles
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Numbered principles displayed beside your About narrative.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextNum = `${String(data.principles.length + 1).padStart(2, '0')}.`;
                      updateField('principles', [
                        ...data.principles,
                        {
                          number: nextNum,
                          title: 'Full-Stack Reliability',
                          description:
                            'Clean frontend architecture backed by resilient APIs and tested data contracts.',
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Principle</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {data.principles.map((principle, idx) => (
                    <div
                      key={`principle-edit-${idx}`}
                      className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={principle.number}
                          onChange={(e) => {
                            const next = [...data.principles];
                            next[idx] = { ...principle, number: e.target.value };
                            updateField('principles', next);
                          }}
                          placeholder="01."
                          className={`w-16 ${COMPACT_INPUT_CLASS} font-mono`}
                        />
                        <input
                          type="text"
                          value={principle.title}
                          onChange={(e) => {
                            const next = [...data.principles];
                            next[idx] = { ...principle, title: e.target.value };
                            updateField('principles', next);
                          }}
                          placeholder="Principle title"
                          className={`flex-1 min-w-0 ${COMPACT_INPUT_CLASS} font-medium`}
                        />
                        {data.principles.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'principles',
                                data.principles.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label={`Remove ${principle.title}`}
                            className="p-1.5 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={principle.description}
                        onChange={(e) => {
                          const next = [...data.principles];
                          next[idx] = {
                            ...principle,
                            description: e.target.value,
                          };
                          updateField('principles', next);
                        }}
                        placeholder="Describe how you approach frontend, backend, or product architecture..."
                        className={`w-full ${COMPACT_INPUT_CLASS}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= PROJECTS TAB ================= */}
          {activeTab === 'projects' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Add your own projects with cover photos, gallery images, and links.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewProjectForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showNewProjectForm ? 'Hide Form' : 'New Project'}</span>
                </button>
              </div>

              {/* Engagement Scopes / Project Categories CRUD */}
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-3">
                <div className="space-y-0.5">
                  <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                    Engagement Scopes &amp; Categories
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Create, rename, or remove Selected Work filter categories.
                  </p>
                </div>
                <div className="space-y-2">
                  {categories.map((scope, idx) => (
                    <div key={`drawer-scope-${idx}`} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={scope}
                        onChange={(e) => handleRenameScope(idx, e.target.value)}
                        onBlur={(e) => {
                          if (!e.target.value.trim()) {
                            handleRenameScope(idx, 'Product Design');
                          }
                        }}
                        aria-label={`Engagement scope ${idx + 1}`}
                        className={`flex-1 ${COMPACT_INPUT_CLASS}`}
                      />
                      {categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveScope(idx)}
                          aria-label={`Delete scope ${scope}`}
                          className="p-2 text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newScopeInput}
                    onChange={(e) => setNewScopeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddScope();
                      }
                    }}
                    placeholder="Add custom engagement scope..."
                    className={`flex-1 ${COMPACT_INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={handleAddScope}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Scope</span>
                  </button>
                </div>
              </div>

              {/* Direct Create New Project Form */}
              {showNewProjectForm && (
                <form
                  onSubmit={handleCreateProject}
                  className="p-5 rounded-xl border border-[#2563EB]/40 dark:border-blue-500/40 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                      Add New Project
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewProjectForm(false)}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={newProjectTitle}
                      onChange={(e) => setNewProjectTitle(e.target.value)}
                      placeholder="Project title *"
                      className={`${COMPACT_INPUT_CLASS} font-medium`}
                    />
                    <select
                      value={categories.includes(newProjectCategory) ? newProjectCategory : categories[0]}
                      onChange={(e) =>
                        setNewProjectCategory(e.target.value as ProjectCategory)
                      }
                      className={COMPACT_INPUT_CLASS}
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={newProjectSubtitle}
                    onChange={(e) => setNewProjectSubtitle(e.target.value)}
                    placeholder="One-line project headline / subtitle"
                    className={`w-full ${COMPACT_INPUT_CLASS}`}
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={newProjectClient}
                      onChange={(e) => setNewProjectClient(e.target.value)}
                      placeholder="Client"
                      className={COMPACT_INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={newProjectYear}
                      onChange={(e) => setNewProjectYear(e.target.value)}
                      placeholder="Year"
                      className={`${COMPACT_INPUT_CLASS} font-mono`}
                    />
                    <input
                      type="text"
                      value={newProjectDuration}
                      onChange={(e) => setNewProjectDuration(e.target.value)}
                      placeholder="Duration (e.g. 8 wks)"
                      className={COMPACT_INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={newProjectTeamSize}
                      onChange={(e) => setNewProjectTeamSize(e.target.value)}
                      placeholder="Team size (e.g. 4)"
                      className={COMPACT_INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      value={newProjectLiveUrl}
                      onChange={(e) => setNewProjectLiveUrl(e.target.value)}
                      placeholder="Live project URL (https://...)"
                      className={COMPACT_INPUT_CLASS}
                    />
                    <input
                      type="url"
                      value={newProjectRepoUrl}
                      onChange={(e) => setNewProjectRepoUrl(e.target.value)}
                      placeholder="GitHub / source link (optional)"
                      className={COMPACT_INPUT_CLASS}
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={newProjectSummary}
                    onChange={(e) => setNewProjectSummary(e.target.value)}
                    placeholder="Project overview & key features..."
                    className={`w-full ${COMPACT_INPUT_CLASS}`}
                  />

                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Programming Languages &amp; Stack
                    </label>
                    <input
                      type="text"
                      value={newProjectLanguages}
                      onChange={(e) => setNewProjectLanguages(e.target.value)}
                      placeholder="TypeScript, React, Node.js, Python (comma-separated)"
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {LANGUAGE_SUGGESTIONS.map((lang) => {
                        const active = newProjectLanguages
                          .split(',')
                          .map((s) => s.trim().toLowerCase())
                          .includes(lang.toLowerCase());
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => toggleNewProjectLanguage(lang)}
                            className={`px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#111214] text-white border-[#111214] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400 dark:bg-[#0D0E12] dark:text-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600'
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cover + Gallery Images */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Project Images
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Cover</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleImageUpload(e.target.files?.[0], setNewProjectImageUrl)
                            }
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Add Gallery Photos</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) =>
                              handleMultiImageUpload(e.target.files, (urls) =>
                                setNewProjectGallery((prev) => [...prev, ...urls])
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>

                    <input
                      type="url"
                      value={
                        newProjectImageUrl.startsWith('data:')
                          ? ''
                          : newProjectImageUrl
                      }
                      onChange={(e) => setNewProjectImageUrl(e.target.value)}
                      placeholder="Or paste cover image URL..."
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />

                    {(newProjectImageUrl || newProjectGallery.length > 0) && (
                      <div className="flex items-center gap-2 overflow-x-auto pt-1">
                        {newProjectImageUrl && (
                          <div className="relative w-20 h-14 rounded-lg overflow-hidden border border-[#2563EB] shrink-0">
                            <img
                              src={newProjectImageUrl}
                              alt="New cover preview"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        {newProjectGallery.map((img, i) => (
                          <div
                            key={`new-gal-${i}`}
                            className="relative w-20 h-14 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0"
                          >
                            <img
                              src={img}
                              alt={`Gallery ${i + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setNewProjectGallery((prev) =>
                                  prev.filter((_, idx) => idx !== i)
                                )
                              }
                              aria-label="Remove gallery photo"
                              className="absolute top-0.5 right-0.5 w-5 h-5 rounded bg-black/70 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Project to Portfolio</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Existing Projects List */}
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {data.projects.map((project, index) => {
                  const isExpanded = expandedProjectId === project.id;
                  const gallery = project.galleryImages ?? [];
                  return (
                    <div
                      key={project.id}
                      ref={(el) => {
                        projectCardRefs.current[project.id] = el;
                      }}
                      className="py-5 first:pt-0 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {project.imageUrl && (
                            <img
                              src={project.imageUrl}
                              alt={project.title}
                              referrerPolicy="no-referrer"
                              className="w-10 h-8 rounded object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                            />
                          )}
                          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                            0{index + 1}
                          </span>
                          <span className="text-sm font-medium text-[#111214] dark:text-zinc-100 truncate">
                            {project.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProjectId(isExpanded ? null : project.id)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Less' : 'Full Details'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {data.projects.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeProject(project.id)}
                              aria-label={`Remove ${project.title}`}
                              className="text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={project.title}
                          onChange={(e) =>
                            updateProject(project.id, { title: e.target.value })
                          }
                          placeholder="Project title"
                          className={`${COMPACT_INPUT_CLASS} font-medium`}
                        />
                        <select
                          value={project.category}
                          onChange={(e) =>
                            updateProject(project.id, {
                              category: e.target.value as ProjectCategory,
                            })
                          }
                          className={COMPACT_INPUT_CLASS}
                        >
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <input
                        type="text"
                        value={project.subtitle}
                        onChange={(e) =>
                          updateProject(project.id, { subtitle: e.target.value })
                        }
                        placeholder="Short subtitle"
                        className={`w-full ${COMPACT_INPUT_CLASS}`}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="url"
                          value={project.liveUrl ?? ''}
                          onChange={(e) =>
                            updateProject(project.id, {
                              liveUrl: e.target.value || undefined,
                            })
                          }
                          placeholder="Live project URL"
                          className={COMPACT_INPUT_CLASS}
                        />
                        <input
                          type="url"
                          value={project.repoUrl ?? ''}
                          onChange={(e) =>
                            updateProject(project.id, {
                              repoUrl: e.target.value || undefined,
                            })
                          }
                          placeholder="GitHub / source link"
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={(project.languages ?? []).join(', ')}
                          onChange={(e) =>
                            updateProject(project.id, {
                              languages: e.target.value
                                .split(',')
                                .map((lang) => lang.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="Programming languages (e.g. TypeScript, React, Python, SQL)"
                          aria-label={`${project.title} programming languages`}
                          className={`w-full ${COMPACT_INPUT_CLASS}`}
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {LANGUAGE_SUGGESTIONS.map((lang) => {
                            const active = (project.languages ?? []).some(
                              (item) => item.toLowerCase() === lang.toLowerCase()
                            );
                            return (
                              <button
                                key={lang}
                                type="button"
                                onClick={() => toggleProjectLanguage(project, lang)}
                                className={`px-2 py-1 text-xs rounded-lg border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#111214] text-white border-[#111214] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                                    : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400 dark:bg-[#0D0E12] dark:text-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600'
                                }`}
                              >
                                {lang}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                        <span className="text-zinc-500 dark:text-zinc-400">
                          Photos ({(project.imageUrl ? 1 : 0) + gallery.length})
                        </span>
                        <div className="flex items-center gap-4">
                          <label className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Change Cover</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleImageUpload(e.target.files?.[0], (url) =>
                                  updateProject(project.id, {
                                    imageUrl: url,
                                    visualType: 'photo',
                                  })
                                )
                              }
                            />
                          </label>
                          <label className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>Add Gallery Images</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) =>
                                handleMultiImageUpload(e.target.files, (urls) =>
                                  updateProject(project.id, {
                                    galleryImages: [...gallery, ...urls],
                                  })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>

                      {gallery.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pt-1">
                          {gallery.map((imgUrl, gIdx) => (
                            <div
                              key={`${project.id}-g-${gIdx}`}
                              className="relative w-16 h-12 rounded-md overflow-hidden border border-zinc-200 dark:border-zinc-800 shrink-0"
                            >
                              <img
                                src={imgUrl}
                                alt={`${project.title} gallery ${gIdx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateProject(project.id, {
                                    galleryImages: gallery.filter(
                                      (_, i) => i !== gIdx
                                    ),
                                  })
                                }
                                aria-label="Remove gallery photo"
                                className="absolute top-0.5 right-0.5 w-4 h-4 rounded bg-black/75 text-white flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {isExpanded && (
                        <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <input
                              type="text"
                              value={project.client}
                              onChange={(e) =>
                                updateProject(project.id, { client: e.target.value })
                              }
                              placeholder="Client"
                              className={COMPACT_INPUT_CLASS}
                            />
                            <input
                              type="text"
                              value={project.year}
                              onChange={(e) =>
                                updateProject(project.id, { year: e.target.value })
                              }
                              placeholder="Year"
                              className={`${COMPACT_INPUT_CLASS} font-mono`}
                            />
                            <input
                              type="text"
                              value={project.duration}
                              onChange={(e) =>
                                updateProject(project.id, {
                                  duration: e.target.value,
                                })
                              }
                              placeholder="Duration"
                              className={COMPACT_INPUT_CLASS}
                            />
                            <input
                              type="text"
                              value={project.teamSize ?? ''}
                              onChange={(e) =>
                                updateProject(project.id, {
                                  teamSize: e.target.value || undefined,
                                })
                              }
                              placeholder="Team size"
                              className={COMPACT_INPUT_CLASS}
                            />
                          </div>
                          <input
                            type="text"
                            value={project.role}
                            onChange={(e) =>
                              updateProject(project.id, { role: e.target.value })
                            }
                            placeholder="Your role on this project"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <input
                            type="url"
                            value={
                              project.imageUrl?.startsWith('data:')
                                ? ''
                                : project.imageUrl ?? ''
                            }
                            onChange={(e) =>
                              updateProject(project.id, {
                                imageUrl: e.target.value,
                                visualType: 'photo',
                              })
                            }
                            placeholder="Cover image URL (optional)"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <textarea
                            rows={2}
                            value={project.summary}
                            onChange={(e) =>
                              updateProject(project.id, { summary: e.target.value })
                            }
                            placeholder="Project summary"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <textarea
                            rows={2}
                            value={project.challenge}
                            onChange={(e) =>
                              updateProject(project.id, { challenge: e.target.value })
                            }
                            placeholder="01. The Challenge"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <textarea
                            rows={2}
                            value={project.approach}
                            onChange={(e) =>
                              updateProject(project.id, { approach: e.target.value })
                            }
                            placeholder="02. Design & Engineering"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <textarea
                            rows={2}
                            value={project.outcome}
                            onChange={(e) =>
                              updateProject(project.id, { outcome: e.target.value })
                            }
                            placeholder="03. Measured Outcome"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                          <input
                            type="text"
                            value={project.deliverables.join(', ')}
                            onChange={(e) =>
                              updateProject(project.id, {
                                deliverables: e.target.value
                                  .split(',')
                                  .map((d) => d.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="Deliverables (comma-separated)"
                            className={`w-full ${COMPACT_INPUT_CLASS}`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= EDUCATION TAB (SCHOOL & COLLEGE) ================= */}
          {activeTab === 'education' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Add your college, university, high school, or bootcamp records.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewEducationForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {showNewEducationForm ? 'Hide Form' : 'Add School / College'}
                  </span>
                </button>
              </div>

              {showNewEducationForm && (
                <form
                  onSubmit={handleCreateEducation}
                  className="p-5 rounded-xl border border-[#2563EB]/40 dark:border-blue-500/40 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                      Add School or College
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewEducationForm(false)}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={newEduLevel}
                      onChange={(e) =>
                        setNewEduLevel(e.target.value as EducationLevel)
                      }
                      className={COMPACT_INPUT_CLASS}
                    >
                      {EDUCATION_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newEduPeriod}
                      onChange={(e) => setNewEduPeriod(e.target.value)}
                      placeholder="Years (e.g. 2021 — 2025)"
                      className={`${COMPACT_INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <input
                    type="text"
                    required
                    value={newEduInstitution}
                    onChange={(e) => setNewEduInstitution(e.target.value)}
                    placeholder="School or College Name *"
                    className={`w-full ${COMPACT_INPUT_CLASS} font-medium`}
                  />

                  <input
                    type="text"
                    required
                    value={newEduDegree}
                    onChange={(e) => setNewEduDegree(e.target.value)}
                    placeholder="Degree, Course, or Class / Stream (e.g. B.Tech CSE / Class XII) *"
                    className={`w-full ${COMPACT_INPUT_CLASS}`}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newEduLocation}
                      onChange={(e) => setNewEduLocation(e.target.value)}
                      placeholder="City / Location"
                      className={COMPACT_INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={newEduGrade}
                      onChange={(e) => setNewEduGrade(e.target.value)}
                      placeholder="Grade / CGPA / %"
                      className={`${COMPACT_INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={newEduHighlights}
                    onChange={(e) => setNewEduHighlights(e.target.value)}
                    placeholder="Achievements, clubs, honors, or coursework (optional)"
                    className={`w-full ${COMPACT_INPUT_CLASS}`}
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save Education</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {data.education.map((edu) => (
                  <div key={edu.id} className="py-5 first:pt-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={edu.level}
                        onChange={(e) =>
                          updateEducation(edu.id, {
                            level: e.target.value as EducationLevel,
                          })
                        }
                        className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#0D0E12] text-[#2563EB] dark:text-blue-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB]"
                      >
                        {EDUCATION_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeEducation(edu.id)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) =>
                        updateEducation(edu.id, { institution: e.target.value })
                      }
                      placeholder="Institution name"
                      className={`w-full ${COMPACT_INPUT_CLASS} font-medium`}
                    />

                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) =>
                        updateEducation(edu.id, { degree: e.target.value })
                      }
                      placeholder="Degree or class"
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />

                    <div className="grid grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={edu.period}
                        onChange={(e) =>
                          updateEducation(edu.id, { period: e.target.value })
                        }
                        placeholder="Years"
                        className={`${COMPACT_INPUT_CLASS} font-mono`}
                      />
                      <input
                        type="text"
                        value={edu.location}
                        onChange={(e) =>
                          updateEducation(edu.id, { location: e.target.value })
                        }
                        placeholder="Location"
                        className={COMPACT_INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={edu.grade ?? ''}
                        onChange={(e) =>
                          updateEducation(edu.id, {
                            grade: e.target.value || undefined,
                          })
                        }
                        placeholder="CGPA / %"
                        className={`${COMPACT_INPUT_CLASS} font-mono`}
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={edu.highlights ?? ''}
                      onChange={(e) =>
                        updateEducation(edu.id, {
                          highlights: e.target.value || undefined,
                        })
                      }
                      placeholder="Highlights or coursework"
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= CERTIFICATES TAB ================= */}
          {activeTab === 'certificates' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Add certificates, upload certificate photos, and link credential IDs.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewCertForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showNewCertForm ? 'Hide Form' : 'Add Certificate'}</span>
                </button>
              </div>

              {showNewCertForm && (
                <form
                  onSubmit={handleCreateCertificate}
                  className="p-5 rounded-xl border border-[#2563EB]/40 dark:border-blue-500/40 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                      Add New Certificate
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewCertForm(false)}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <input
                    type="text"
                    required
                    value={newCertTitle}
                    onChange={(e) => setNewCertTitle(e.target.value)}
                    placeholder="Certificate title (e.g. AWS Cloud Practitioner) *"
                    className={`w-full ${COMPACT_INPUT_CLASS} font-medium`}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={newCertIssuer}
                      onChange={(e) => setNewCertIssuer(e.target.value)}
                      placeholder="Issued by (e.g. Coursera, Google, AWS) *"
                      className={COMPACT_INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={newCertYear}
                      onChange={(e) => setNewCertYear(e.target.value)}
                      placeholder="Year"
                      className={`${COMPACT_INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newCertCredentialId}
                      onChange={(e) => setNewCertCredentialId(e.target.value)}
                      placeholder="Credential ID (optional)"
                      className={`${COMPACT_INPUT_CLASS} font-mono`}
                    />
                    <input
                      type="url"
                      value={newCertUrl}
                      onChange={(e) => setNewCertUrl(e.target.value)}
                      placeholder="Verification link (https://...)"
                      className={COMPACT_INPUT_CLASS}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      Certificate Photo / Scan (optional)
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Certificate Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(e.target.files?.[0], setNewCertImageUrl)
                        }
                      />
                    </label>
                  </div>

                  {newCertImageUrl && (
                    <div className="relative w-36 h-24 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800">
                      <img
                        src={newCertImageUrl}
                        alt="Certificate preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setNewCertImageUrl('')}
                        aria-label="Clear certificate photo"
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save Certificate</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {data.certificates.map((cert) => (
                  <div key={cert.id} className="py-5 first:pt-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {cert.year} · {cert.issuer}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCertificate(cert.id)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={cert.title}
                      onChange={(e) =>
                        updateCertificate(cert.id, { title: e.target.value })
                      }
                      placeholder="Certificate title"
                      className={`w-full ${COMPACT_INPUT_CLASS} font-medium`}
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={cert.issuer}
                        onChange={(e) =>
                          updateCertificate(cert.id, { issuer: e.target.value })
                        }
                        placeholder="Issuer"
                        className={COMPACT_INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={cert.year}
                        onChange={(e) =>
                          updateCertificate(cert.id, { year: e.target.value })
                        }
                        placeholder="Year"
                        className={`${COMPACT_INPUT_CLASS} font-mono`}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={cert.credentialId ?? ''}
                        onChange={(e) =>
                          updateCertificate(cert.id, {
                            credentialId: e.target.value || undefined,
                          })
                        }
                        placeholder="Credential ID"
                        className={`${COMPACT_INPUT_CLASS} font-mono`}
                      />
                      <input
                        type="url"
                        value={cert.credentialUrl ?? ''}
                        onChange={(e) =>
                          updateCertificate(cert.id, {
                            credentialUrl: e.target.value || undefined,
                          })
                        }
                        placeholder="Credential URL"
                        className={COMPACT_INPUT_CLASS}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        {cert.imageUrl ? (
                          <>
                            <img
                              src={cert.imageUrl}
                              alt={cert.title}
                              referrerPolicy="no-referrer"
                              className="w-12 h-8 rounded object-cover border border-zinc-200 dark:border-zinc-800"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateCertificate(cert.id, { imageUrl: undefined })
                              }
                              className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Remove Photo
                            </button>
                          </>
                        ) : (
                          <span className="text-zinc-500 dark:text-zinc-400">
                            No certificate photo uploaded
                          </span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{cert.imageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(e.target.files?.[0], (url) =>
                              updateCertificate(cert.id, { imageUrl: url })
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= CAREER TAB ================= */}
          {activeTab === 'career' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] space-y-2.5">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Experience Section Headline
                </label>
                <input
                  type="text"
                  value={
                    data.experienceHeading ??
                    DEFAULT_PORTFOLIO.experienceHeading ??
                    ''
                  }
                  onChange={(e) =>
                    updateField('experienceHeading', e.target.value)
                  }
                  placeholder="Building real-world web apps through internships & projects."
                  className={INPUT_CLASS}
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    'Building real-world web apps through internships & projects.',
                    'Hands-on engineering across internships & live builds.',
                    'Early-career developer shipping fast, accessible web software.',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateField('experienceHeading', preset)}
                      className={`px-2.5 py-1 text-xs rounded-lg border text-left transition-colors cursor-pointer ${
                        data.experienceHeading === preset
                          ? 'bg-[#111214] text-white border-[#111214] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                          : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400 dark:bg-[#121317] dark:text-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Manage your work history and internships.
                </p>
                <button
                  type="button"
                  onClick={addExperience}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Role</span>
                </button>
              </div>

              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {data.experience.map((exp) => (
                  <div key={exp.id} className="py-5 first:pt-0 space-y-3">
                    <div className="flex items-center justify-between">
                      <input
                        type="text"
                        value={exp.period}
                        onChange={(e) =>
                          updateExperience(exp.id, { period: e.target.value })
                        }
                        className="px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                      />
                      <button
                        type="button"
                        onClick={() => removeExperience(exp.id)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) =>
                          updateExperience(exp.id, { role: e.target.value })
                        }
                        placeholder="Role"
                        className={COMPACT_INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) =>
                          updateExperience(exp.id, { company: e.target.value })
                        }
                        placeholder="Company"
                        className={COMPACT_INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={exp.location}
                        onChange={(e) =>
                          updateExperience(exp.id, { location: e.target.value })
                        }
                        placeholder="Location"
                        className={COMPACT_INPUT_CLASS}
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={exp.impact}
                      onChange={(e) =>
                        updateExperience(exp.id, { impact: e.target.value })
                      }
                      placeholder="Key impact statement"
                      className={`w-full ${COMPACT_INPUT_CLASS}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= CONTACT & LINKS TAB ================= */}
          {activeTab === 'links' && (
            <div className="space-y-6">
              {/* Direct Contact Info */}
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                    Direct Contact Details
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Displayed in your Contact section and shared by your AI assistant.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Mobile / Phone Number
                    </span>
                    <input
                      type="tel"
                      value={data.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Direct Email Address
                    </span>
                    <input
                      type="email"
                      value={data.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="you@domain.com"
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>
              </div>

              {/* Unlimited Custom Links */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                    Custom Links (Resume, Website, YouTube, Instagram, etc.)
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Add as many personal or professional links as you like.
                  </p>
                </div>

                <form
                  onSubmit={handleAddCustomLink}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Label (e.g. Resume, Instagram)"
                    className={`sm:col-span-4 ${COMPACT_INPUT_CLASS}`}
                  />
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className={`sm:col-span-6 ${COMPACT_INPUT_CLASS}`}
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                {data.customLinks.length > 0 && (
                  <div className="space-y-2.5">
                    {data.customLinks.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2"
                      >
                        <Link2 className="w-4 h-4 text-zinc-400 shrink-0" />
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            updateCustomLink(item.id, { label: e.target.value })
                          }
                          placeholder="Label"
                          className={`w-36 sm:w-44 ${COMPACT_INPUT_CLASS}`}
                        />
                        <input
                          type="url"
                          value={item.url}
                          onChange={(e) =>
                            updateCustomLink(item.id, { url: e.target.value })
                          }
                          placeholder="https://..."
                          className={`flex-1 min-w-0 ${COMPACT_INPUT_CLASS}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeCustomLink(item.id)}
                          aria-label={`Remove ${item.label}`}
                          className="p-2 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Standard Social Profiles */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                  Social Profiles
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['github', 'GitHub URL'],
                      ['linkedin', 'LinkedIn URL'],
                      ['dribbble', 'Dribbble URL'],
                      ['twitter', 'X / Twitter URL'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block space-y-1">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {label}
                      </span>
                      <input
                        type="url"
                        value={data.socials[key]}
                        onChange={(e) =>
                          updateField('socials', {
                            ...data.socials,
                            [key]: e.target.value,
                          })
                        }
                        className={`w-full ${COMPACT_INPUT_CLASS}`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= BACKUP TAB ================= */}
          {activeTab === 'backup' && (
            <div className="space-y-6">
              {/* LinkedIn & Social Link Preview Thumbnail */}
              <div className="space-y-3 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
                    LinkedIn &amp; Link Preview Thumbnail
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    When you paste your portfolio link on LinkedIn, WhatsApp, or X,
                    this 1200×630 thumbnail loads automatically.
                  </p>
                </div>

                {/* Live Link-Card Preview */}
                <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0D0E12]">
                  <img
                    src="/og-thumbnail.jpg"
                    alt={`${data.name} social share thumbnail preview`}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[1200/630] object-cover block"
                  />
                  <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 space-y-0.5">
                    <div className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100 truncate">
                      {data.name} — {data.role || 'Full-Stack Web Developer'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={downloadingThumb}
                    onClick={async () => {
                      setDownloadingThumb(true);
                      try {
                        await downloadShareThumbnail(data);
                      } finally {
                        setDownloadingThumb(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {downloadingThumb
                        ? 'Generating PNG...'
                        : 'Download 1200×630 PNG'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const shareUrl =
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/`
                            : 'https://prakash-tau.vercel.app/';
                        await navigator.clipboard.writeText(shareUrl);
                        setCopiedShareUrl(true);
                        window.setTimeout(() => setCopiedShareUrl(false), 2000);
                      } catch {
                        // Ignore clipboard failures in restricted contexts
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111214] dark:text-zinc-100 bg-white dark:bg-[#0D0E12] border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Share Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
                  Export or Import Portfolio Data
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Download a JSON backup of your portfolio edits (including
                  projects, education, certificates, phone, and links) or restore
                  a previously saved file.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111214] dark:text-zinc-100 bg-white dark:bg-[#0D0E12] border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportJson}
                />
              </div>

              {importError && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  Import failed: {importError}
                </p>
              )}
              {importSuccess && (
                <p className="text-sm text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Portfolio restored successfully.</span>
                </p>
              )}

              <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <h3 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
                  Reset to Original Sample
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Clear local customizations and restore the default portfolio
                  content and photography.
                </p>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/70 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Portfolio</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onReset();
                        setConfirmReset(false);
                      }}
                      className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            {cloudSyncStatus === 'saving' && (
              <span className="text-xs text-[#2563EB] dark:text-blue-400 font-medium">
                Syncing changes to live site...
              </span>
            )}
            {cloudSyncStatus === 'saved' && (
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>Published to live portfolio</span>
              </span>
            )}
            {cloudSyncStatus === 'invalid' && (
              <span className="text-xs text-amber-700 dark:text-amber-400">
                Enter valid name, headline & email to sync
              </span>
            )}
            {cloudSyncStatus === 'error' && (
              <span className="text-xs text-red-600 dark:text-red-400 truncate block">
                {cloudSyncError || 'Cloud sync failed — check permissions or network'}
              </span>
            )}
            {cloudSyncStatus === 'idle' && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {cloudSeeded ? 'Synced with Firebase' : 'Draft ready to publish'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onSaveNow && (
              <button
                type="button"
                onClick={onSaveNow}
                disabled={cloudSyncStatus === 'saving'}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#111214] dark:text-zinc-100 bg-white dark:bg-[#121317] border border-zinc-300 dark:border-zinc-700 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Cloud className="w-4 h-4" />
                <span>{cloudSyncStatus === 'saving' ? 'Saving...' : 'Save Live'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
            >
              Done Editing
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
