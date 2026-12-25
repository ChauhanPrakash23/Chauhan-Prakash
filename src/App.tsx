import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'motion/react';
import { DEFAULT_PORTFOLIO } from './data/defaultPortfolio';
import { ANIMATED_THEMES } from './data/animatedThemes';
import { auth, isVerifiedOwner } from './firebase';
import {
  deleteClientFeedback,
  deleteInquiry,
  fetchClientFeedback,
  isPortfolioReadyForCloud,
  markInquiryReplySent,
  saveInquiryReplyDraft,
  saveLivePortfolio,
  submitClientFeedback,
  submitFirestoreInquiry,
  subscribeLivePortfolio,
  subscribeOwnerInquiries,
  updateInquiryReplyStatus,
} from './services/portfolioStore';
import {
  DEFAULT_PROJECT_CATEGORIES,
  type AnimatedThemeId,
  type ClientFeedbackItem,
  type ContactInquiry,
  type PortfolioData,
  type PortfolioProject,
  type ProjectCategory,
} from './types/portfolio';
import { TopNav } from './components/TopNav';
import { MediaFrame } from './components/MediaFrame';
import { ProjectLightbox } from './components/ProjectLightbox';
import { ContactSection } from './components/ContactSection';
import { ClientFeedbackSection } from './components/ClientFeedbackSection';
import {
  CustomizeDrawer,
  type CloudSyncStatus,
  type EditorTab,
  type ThemeMode,
} from './components/CustomizeDrawer';
import { CredentialsSection } from './components/CredentialsSection';
import { CursorCharacter } from './components/CursorCharacter';
import { StudioTiltCard } from './components/StudioTiltCard';
import { EditorialReveal } from './components/EditorialReveal';
import { PortfolioChatbot } from './components/PortfolioChatbot';
import { AnimatedThemeBackdrop } from './components/AnimatedThemeBackdrop';
import { ThemeQuickSwitcher } from './components/ThemeQuickSwitcher';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { PortfolioAnalytics } from './components/PortfolioAnalytics';
import {
  AiReplyManager,
  type DraftReplyResult,
  type DraftTone,
  type SendReplyResult,
} from './components/AiReplyManager';

const STORAGE_KEY = 'editorial_portfolio_data_v1';
const CLIENT_FEEDBACK_KEY = 'editorial_portfolio_client_feedback_v1';
const THEME_KEY = 'editorial_portfolio_theme_v1';
const ANIMATED_THEME_KEY = 'editorial_portfolio_animated_theme_v1';
const THEME_MOTION_KEY = 'editorial_portfolio_theme_motion_v1';
const CHARACTER_KEY = 'editorial_portfolio_character_v1';

type CategoryFilter = 'All' | ProjectCategory;

const MARQUEE_ITEMS = [
  'Full-Stack Engineering',
  'React & TypeScript',
  'Node.js & Cloud APIs',
  'Design Systems',
  'Performance Architecture',
  'Production Web Apps',
];

const BENTO_GRID_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.065,
      delayChildren: 0.04,
    },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
  },
};

const BENTO_CARD_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.975 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.98,
    transition: { duration: 0.15, ease: [0.4, 0, 1, 1] },
  },
};

function loadSavedPortfolio(): PortfolioData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PORTFOLIO;
    const parsed = JSON.parse(raw) as Partial<PortfolioData>;
    if (!parsed.name || !Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      return DEFAULT_PORTFOLIO;
    }

    const meridianDefault = DEFAULT_PORTFOLIO.projects.find(
      (dp) => dp.id === 'meridian-design-system'
    );
    const hydratedProjects = parsed.projects.map((p) => {
      const defaultMatch = DEFAULT_PORTFOLIO.projects.find((dp) => dp.id === p.id);
      if (
        p.id === 'meridian-design-system' &&
        (p.visualType as string) === 'design-system' &&
        meridianDefault
      ) {
        return {
          ...p,
          imageUrl: meridianDefault.imageUrl,
          visualType: 'photo' as const,
          teamSize: p.teamSize ?? defaultMatch?.teamSize,
          languages: p.languages ?? defaultMatch?.languages,
        };
      }
      return {
        ...p,
        teamSize: p.teamSize ?? defaultMatch?.teamSize,
        languages: p.languages ?? defaultMatch?.languages,
      };
    });

    const isLegacyDesignerDefaults =
      parsed.role === 'Product Designer & Creative Engineer' &&
      parsed.headline === 'Designing quiet, resilient digital products that endure.';
    if (isLegacyDesignerDefaults) {
      return {
        ...DEFAULT_PORTFOLIO,
        showPortrait: parsed.showPortrait ?? DEFAULT_PORTFOLIO.showPortrait,
        portraitUrl: parsed.portraitUrl ?? DEFAULT_PORTFOLIO.portraitUrl,
        aiCharacterBehavior:
          parsed.aiCharacterBehavior ?? DEFAULT_PORTFOLIO.aiCharacterBehavior,
        showAiCharacter:
          parsed.showAiCharacter ?? DEFAULT_PORTFOLIO.showAiCharacter,
      };
    }

    const migratedName =
      parsed.name === 'Meera Nair' ? DEFAULT_PORTFOLIO.name : parsed.name;
    const migratedEmail =
      parsed.email === 'hello@meeranair.studio' ||
      parsed.email === 'hello@prakashchauhan.studio'
        ? DEFAULT_PORTFOLIO.email
        : parsed.email ?? DEFAULT_PORTFOLIO.email;
    const migratedTestimonial =
      parsed.testimonial?.quote?.includes('Before Meera joined')
        ? DEFAULT_PORTFOLIO.testimonial
        : parsed.testimonial ?? DEFAULT_PORTFOLIO.testimonial;
    const migratedCustomLinks = (
      Array.isArray(parsed.customLinks)
        ? parsed.customLinks
        : DEFAULT_PORTFOLIO.customLinks
    ).map((item) =>
      item.url === 'https://meeranair.studio/resume'
        ? { ...item, url: 'https://prakashchauhan.studio/resume' }
        : item
    );

    return {
      ...DEFAULT_PORTFOLIO,
      ...parsed,
      name: migratedName,
      email: migratedEmail,
      testimonial: migratedTestimonial,
      phone: parsed.phone ?? DEFAULT_PORTFOLIO.phone,
      education: Array.isArray(parsed.education)
        ? parsed.education
        : DEFAULT_PORTFOLIO.education,
      certificates: Array.isArray(parsed.certificates)
        ? parsed.certificates
        : DEFAULT_PORTFOLIO.certificates,
      customLinks: migratedCustomLinks,
      projectCategories:
        Array.isArray(parsed.projectCategories) && parsed.projectCategories.length > 0
          ? parsed.projectCategories
          : DEFAULT_PORTFOLIO.projectCategories,
      projects: hydratedProjects,
    };
  } catch {
    return DEFAULT_PORTFOLIO;
  }
}

function loadSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function loadSavedCharacterEnabled(): boolean {
  try {
    const saved = localStorage.getItem(CHARACTER_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

function loadSavedAnimatedTheme(): AnimatedThemeId {
  try {
    const saved = localStorage.getItem(ANIMATED_THEME_KEY);
    if (saved && saved in ANIMATED_THEMES) {
      return saved as AnimatedThemeId;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'cobalt';
}

function loadSavedThemeMotion(): boolean {
  try {
    const saved = localStorage.getItem(THEME_MOTION_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

function loadSavedClientFeedback(): ClientFeedbackItem[] {
  try {
    const raw = localStorage.getItem(CLIENT_FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function App() {
  const [portfolio, setPortfolio] = useState<PortfolioData>(loadSavedPortfolio);
  const [clientFeedback, setClientFeedback] = useState<ClientFeedbackItem[]>(
    loadSavedClientFeedback
  );
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(loadSavedTheme);
  const [animatedTheme, setAnimatedTheme] = useState<AnimatedThemeId>(
    loadSavedAnimatedTheme
  );
  const [themeMotion, setThemeMotion] = useState<boolean>(loadSavedThemeMotion);
  const [showCharacter, setShowCharacter] = useState<boolean>(
    loadSavedCharacterEnabled
  );
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [hasFilteredCategory, setHasFilteredCategory] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customizeTab, setCustomizeTab] = useState<EditorTab>('profile');
  const [autoOpenCreator, setAutoOpenCreator] = useState(false);
  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<
    string | null
  >(null);
  const [showScopeManager, setShowScopeManager] = useState(false);
  const [newScopeName, setNewScopeName] = useState('');
  const [editingScopeIdx, setEditingScopeIdx] = useState<number | null>(null);
  const [editingScopeDraft, setEditingScopeDraft] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [replyManagerOpen, setReplyManagerOpen] = useState(false);
  const [replyManagerInquiryId, setReplyManagerInquiryId] = useState<string | null>(
    null
  );
  const [draftingInquiryIds, setDraftingInquiryIds] = useState<Set<string>>(
    () => new Set()
  );

  const autoDraftedIdsRef = useRef<Set<string>>(new Set());
  const syncedProjectIdsRef = useRef<string[]>([]);
  const syncedCertIdsRef = useRef<string[]>([]);
  const pendingCloudSyncRef = useRef(false);
  const isSavingCloudRef = useRef(false);
  const queuedPortfolioRef = useRef<PortfolioData | null>(null);
  const latestPortfolioRef = useRef(portfolio);
  const saveTimerRef = useRef<number | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    latestPortfolioRef.current = portfolio;
  }, [portfolio]);

  const isOwner = useMemo(() => isVerifiedOwner(user), [user]);

  const openCustomize = (
    tab: EditorTab = 'profile',
    openCreator = false,
    projectId: string | null = null
  ) => {
    if (!isOwner) {
      setAuthModalOpen(true);
      return;
    }
    setCustomizeTab(tab);
    setAutoOpenCreator(openCreator);
    setFocusProjectId(projectId);
    setCustomizeOpen(true);
  };

  const heroSectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const portraitParallaxY = useTransform(heroScrollProgress, [0, 1], [0, 32]);
  const portraitParallaxScale = useTransform(
    heroScrollProgress,
    [0, 1],
    [1.03, 1.1]
  );

  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden'
  );
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState !== 'hidden');
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!isVerifiedOwner(currentUser)) {
        setCustomizeOpen(false);
        setReplyManagerOpen(false);
        setInquiries([]);
        autoDraftedIdsRef.current.clear();
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore listener for live portfolio updates while tab is active & online
  useEffect(() => {
    if (!authReady || !isTabVisible || !isOnline) return;
    const unsubscribe = subscribeLivePortfolio(
      (res) => {
        if (pendingCloudSyncRef.current || isSavingCloudRef.current) {
          return;
        }
        if (res.exists && res.portfolio) {
          syncedProjectIdsRef.current = res.projectIds;
          syncedCertIdsRef.current = res.certificateIds;
          setCloudSeeded(true);
          setPortfolio(res.portfolio);
          if (typeof res.portfolio.showAiCharacter === 'boolean') {
            setShowCharacter(res.portfolio.showAiCharacter);
          }
        } else {
          setCloudSeeded(false);
        }
      },
      (err) => {
        console.warn('Unable to sync live portfolio snapshot:', err);
      }
    );
    return unsubscribe;
  }, [authReady, isTabVisible, isOnline]);

  // Fetch public client feedback entries once when active & online
  useEffect(() => {
    if (!authReady || !isTabVisible || !isOnline) return;
    let cancelled = false;
    fetchClientFeedback()
      .then((items) => {
        if (cancelled) return;
        setClientFeedback(items);
        try {
          localStorage.setItem(CLIENT_FEEDBACK_KEY, JSON.stringify(items));
        } catch {
          // Ignore storage quota errors
        }
      })
      .catch((err) => {
        console.warn('Unable to load client feedback:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, isTabVisible, isOnline]);

  // Real-time Firestore listener for incoming inquiries while owner is active & online
  useEffect(() => {
    if (!authReady || !isOwner || !user) {
      setInquiries([]);
      return;
    }
    if (!isTabVisible || !isOnline) return;
    const unsubscribe = subscribeOwnerInquiries(
      user,
      (list) => setInquiries(list),
      (err) => console.warn('Unable to sync owner inquiries:', err)
    );
    return unsubscribe;
  }, [authReady, isOwner, user, isTabVisible, isOnline]);

  // Same-browser real-time sync across tabs (portfolio edits + themes + dark mode)
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('prakash_portfolio_realtime_v1');
        broadcastRef.current = channel;
        channel.onmessage = (event: MessageEvent) => {
          const msg = event.data as
            | { type: 'portfolio'; payload: PortfolioData }
            | { type: 'theme'; payload: ThemeMode }
            | { type: 'animatedTheme'; payload: AnimatedThemeId }
            | { type: 'themeMotion'; payload: boolean }
            | { type: 'showCharacter'; payload: boolean }
            | undefined;
          if (!msg) return;
          if (msg.type === 'portfolio' && !pendingCloudSyncRef.current) {
            setPortfolio(msg.payload);
          } else if (msg.type === 'theme') {
            setTheme(msg.payload);
          } else if (msg.type === 'animatedTheme') {
            setAnimatedTheme(msg.payload);
          } else if (msg.type === 'themeMotion') {
            setThemeMotion(msg.payload);
          } else if (msg.type === 'showCharacter') {
            setShowCharacter(msg.payload);
          }
        };
      } catch {
        broadcastRef.current = null;
      }
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
      } else if (
        e.key === ANIMATED_THEME_KEY &&
        e.newValue &&
        e.newValue in ANIMATED_THEMES
      ) {
        setAnimatedTheme(e.newValue as AnimatedThemeId);
      } else if (e.key === THEME_MOTION_KEY && e.newValue !== null) {
        setThemeMotion(e.newValue !== 'false');
      } else if (e.key === CHARACTER_KEY && e.newValue !== null) {
        setShowCharacter(e.newValue !== 'false');
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      broadcastRef.current?.close();
      broadcastRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
    broadcastRef.current?.postMessage({ type: 'theme', payload: theme });
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.animatedTheme = animatedTheme;
    try {
      localStorage.setItem(ANIMATED_THEME_KEY, animatedTheme);
    } catch {
      // Ignore storage quota errors
    }
    broadcastRef.current?.postMessage({
      type: 'animatedTheme',
      payload: animatedTheme,
    });
  }, [animatedTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_MOTION_KEY, String(themeMotion));
    } catch {
      // Ignore storage quota errors
    }
    broadcastRef.current?.postMessage({
      type: 'themeMotion',
      payload: themeMotion,
    });
  }, [themeMotion]);

  useEffect(() => {
    try {
      localStorage.setItem(CHARACTER_KEY, String(showCharacter));
    } catch {
      // Ignore storage quota errors
    }
    broadcastRef.current?.postMessage({
      type: 'showCharacter',
      payload: showCharacter,
    });
  }, [showCharacter]);

  useEffect(() => {
    document.title = portfolio.name;
    if (isOwner) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [portfolio, isOwner]);

  const persistPortfolioToCloud = useCallback(
    async (targetPortfolio: PortfolioData) => {
      if (!isOwner || !user) return;
      if (!isPortfolioReadyForCloud(targetPortfolio)) {
        setCloudSyncStatus('invalid');
        return;
      }

      if (isSavingCloudRef.current) {
        queuedPortfolioRef.current = targetPortfolio;
        return;
      }

      isSavingCloudRef.current = true;
      setCloudSyncStatus('saving');
      setCloudSyncError(null);
      try {
        let currentToSave: PortfolioData | null = targetPortfolio;
        while (currentToSave) {
          queuedPortfolioRef.current = null;
          const result = await saveLivePortfolio(
            currentToSave,
            user,
            syncedProjectIdsRef.current,
            syncedCertIdsRef.current
          );
          syncedProjectIdsRef.current = result.projectIds;
          syncedCertIdsRef.current = result.certificateIds;
          currentToSave = queuedPortfolioRef.current;
        }
        pendingCloudSyncRef.current = false;
        setCloudSeeded(true);
        setCloudSyncStatus('saved');
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'Unable to save to cloud.'
        );
      } finally {
        isSavingCloudRef.current = false;
      }
    },
    [isOwner, user]
  );

  // Fast real-time debounced save + instant flush when hiding tab
  useEffect(() => {
    if (!isOwner || !pendingCloudSyncRef.current) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistPortfolioToCloud(portfolio);
    }, 400);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [portfolio, isOwner, persistPortfolioToCloud]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'hidden' &&
        isOwner &&
        pendingCloudSyncRef.current
      ) {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        void persistPortfolioToCloud(latestPortfolioRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isOwner, persistPortfolioToCloud]);

  const handleOwnerPortfolioChange = (next: PortfolioData) => {
    if (!isOwner) return;
    pendingCloudSyncRef.current = true;
    setCloudSyncStatus('saving');
    setPortfolio(next);
    broadcastRef.current?.postMessage({ type: 'portfolio', payload: next });
  };

  const handleResetPortfolio = () => {
    if (!isOwner) return;
    pendingCloudSyncRef.current = true;
    setPortfolio(DEFAULT_PORTFOLIO);
    broadcastRef.current?.postMessage({
      type: 'portfolio',
      payload: DEFAULT_PORTFOLIO,
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const handleOwnerSignOut = async () => {
    try {
      await signOut(auth);
      setCustomizeOpen(false);
    } catch {
      // Ignore sign-out errors
    }
  };

  const projectCategories = useMemo(() => {
    const base =
      portfolio.projectCategories && portfolio.projectCategories.length > 0
        ? portfolio.projectCategories
        : [...DEFAULT_PROJECT_CATEGORIES];
    const list: string[] = [];
    const seen = new Set<string>();
    for (const item of base) {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        list.push(trimmed);
      }
    }
    for (const project of portfolio.projects) {
      const trimmed = project.category.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        list.push(trimmed);
      }
    }
    return list.length > 0 ? list : [...DEFAULT_PROJECT_CATEGORIES];
  }, [portfolio.projectCategories, portfolio.projects]);

  const filterOptions = useMemo<CategoryFilter[]>(
    () => ['All', ...projectCategories],
    [projectCategories]
  );

  useEffect(() => {
    if (
      activeCategory !== 'All' &&
      !projectCategories.includes(activeCategory)
    ) {
      setActiveCategory('All');
    }
  }, [activeCategory, projectCategories]);

  const handleAddEngagementScope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    const trimmed = newScopeName.trim();
    if (!trimmed) return;
    if (
      projectCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())
    ) {
      setNewScopeName('');
      return;
    }
    handleOwnerPortfolioChange({
      ...portfolio,
      projectCategories: [...projectCategories, trimmed],
    });
    setNewScopeName('');
  };

  const handleSaveScopeRename = (idx: number) => {
    if (!isOwner) return;
    const oldName = projectCategories[idx];
    const nextName = editingScopeDraft.trim();
    if (!oldName || !nextName) {
      setEditingScopeIdx(null);
      return;
    }
    const nextCategories = projectCategories.map((cat, i) =>
      i === idx ? nextName : cat
    );
    const updatedProjects = portfolio.projects.map((p) =>
      p.category === oldName ? { ...p, category: nextName } : p
    );
    handleOwnerPortfolioChange({
      ...portfolio,
      projectCategories: nextCategories,
      projects: updatedProjects,
    });
    if (activeCategory === oldName) {
      setActiveCategory(nextName);
    }
    setEditingScopeIdx(null);
  };

  const handleDeleteEngagementScope = (scopeName: string) => {
    if (!isOwner || projectCategories.length <= 1) return;
    const nextCategories = projectCategories.filter((c) => c !== scopeName);
    const fallback = nextCategories[0] ?? 'Product Design';
    const updatedProjects = portfolio.projects.map((p) =>
      p.category === scopeName ? { ...p, category: fallback } : p
    );
    handleOwnerPortfolioChange({
      ...portfolio,
      projectCategories: nextCategories,
      projects: updatedProjects,
    });
    if (activeCategory === scopeName) {
      setActiveCategory('All');
    }
    setEditingScopeIdx(null);
  };

  const handleDeleteProject = (projectId: string) => {
    if (!isOwner || portfolio.projects.length <= 1) return;
    handleOwnerPortfolioChange({
      ...portfolio,
      projects: portfolio.projects.filter((p) => p.id !== projectId),
    });
    if (selectedProjectId === projectId) {
      setSelectedProjectId(null);
    }
    setConfirmDeleteProjectId(null);
  };

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'All') return portfolio.projects;
    return portfolio.projects.filter((p) => p.category === activeCategory);
  }, [portfolio.projects, activeCategory]);

  const selectedProject: PortfolioProject | null = useMemo(() => {
    if (!selectedProjectId) return null;
    return portfolio.projects.find((p) => p.id === selectedProjectId) ?? null;
  }, [portfolio.projects, selectedProjectId]);

  const handleSelectAdjacentProject = (direction: 'prev' | 'next') => {
    const list =
      filteredProjects.length > 0 ? filteredProjects : portfolio.projects;
    if (list.length <= 1 || !selectedProjectId) return;
    const currentIndex = list.findIndex((p) => p.id === selectedProjectId);
    if (currentIndex === -1) return;
    const nextIndex =
      direction === 'next'
        ? (currentIndex + 1) % list.length
        : (currentIndex - 1 + list.length) % list.length;
    setSelectedProjectId(list[nextIndex].id);
  };

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAddInquiry = async (
    payload: Omit<ContactInquiry, 'id' | 'submittedAt'> & {
      source?: 'chatbot' | 'contact-form';
      chatContext?: string;
    }
  ) => {
    const saved = await submitFirestoreInquiry(payload);
    if (isOwner) {
      setInquiries((prev) =>
        prev.some((i) => i.id === saved.id) ? prev : [saved, ...prev]
      );
    }
    // Forward to backend inquiry endpoint so optional owner email alerts (RESEND_API_KEY) fire
    fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        ownerEmail: portfolio.email,
      }),
    }).catch(() => {
      // Primary record is already stored safely in Firestore
    });
  };

  const openReplyManager = (inquiryId?: string) => {
    if (!isOwner) {
      setAuthModalOpen(true);
      return;
    }
    setReplyManagerInquiryId(inquiryId ?? null);
    setReplyManagerOpen(true);
  };

  const handleDraftInquiryReply = useCallback(
    async (
      inquiry: ContactInquiry,
      options: { tone: DraftTone; ownerInstructions?: string }
    ): Promise<DraftReplyResult> => {
      if (!isOwner || !user) {
        throw new Error('Only the verified portfolio owner can generate reply drafts.');
      }
      setDraftingInquiryIds((prev) => {
        const next = new Set(prev);
        next.add(inquiry.id);
        return next;
      });
      try {
        const idToken = await user.getIdToken();
        const resp = await fetch('/api/inquiries/draft-reply', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            inquiry: {
              name: inquiry.name,
              email: inquiry.email,
              scope: inquiry.scope,
              message: inquiry.message,
              source: inquiry.source ?? 'contact-form',
              chatContext: inquiry.chatContext,
            },
            portfolioContext: {
              name: latestPortfolioRef.current.name,
              role: latestPortfolioRef.current.role,
              location: latestPortfolioRef.current.location,
              availability: latestPortfolioRef.current.availability,
              email: latestPortfolioRef.current.email,
              aboutHeading: latestPortfolioRef.current.aboutHeading,
              capabilities: latestPortfolioRef.current.capabilities,
              projects: latestPortfolioRef.current.projects.map((p) => ({
                title: p.title,
                category: p.category,
                summary: p.summary,
                languages: p.languages,
              })),
              experience: latestPortfolioRef.current.experience.map((e) => ({
                role: e.role,
                company: e.company,
                period: e.period,
              })),
            },
            tone: options.tone,
            ownerInstructions: options.ownerInstructions,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'Could not draft a reply right now.');
        }

        const drafted: DraftReplyResult = {
          subject: String(data.subject ?? `Re: ${inquiry.scope} inquiry`),
          body: String(data.body ?? ''),
          summary: typeof data.summary === 'string' ? data.summary : undefined,
          draftedAt: String(
            data.draftedAt ??
              new Date().toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })
          ),
        };

        // Always save draft with pending_approval — NEVER send automatically
        await saveInquiryReplyDraft(
          inquiry.id,
          {
            subject: drafted.subject,
            body: drafted.body,
            ownerNote: options.ownerInstructions,
            draftedAt: drafted.draftedAt,
          },
          user
        );

        return drafted;
      } finally {
        setDraftingInquiryIds((prev) => {
          const next = new Set(prev);
          next.delete(inquiry.id);
          return next;
        });
      }
    },
    [isOwner, user]
  );

  // Auto-draft pending inquiries once when owner is online (strictly saves as pending_approval; NEVER sends)
  useEffect(() => {
    if (!authReady || !isOwner || !user || !isOnline || !isTabVisible) return;
    const candidate = inquiries.find(
      (inq) =>
        inq.replyStatus !== 'sent' &&
        inq.replyStatus !== 'rejected' &&
        !inq.aiDraftBody?.trim() &&
        !autoDraftedIdsRef.current.has(inq.id)
    );
    if (!candidate) return;
    autoDraftedIdsRef.current.add(candidate.id);
    void handleDraftInquiryReply(candidate, { tone: 'warm' }).catch((err) => {
      console.warn('Auto-draft reply skipped:', err);
    });
  }, [authReady, isOwner, user, isOnline, isTabVisible, inquiries, handleDraftInquiryReply]);

  const handleSaveInquiryDraft = async (
    inquiryId: string,
    draft: { subject: string; body: string; ownerNote?: string }
  ) => {
    if (!isOwner || !user) return;
    await saveInquiryReplyDraft(inquiryId, draft, user);
  };

  const handleHumanizeInquiryReply = useCallback(
    async (
      inquiry: ContactInquiry,
      payload: { subject: string; body: string; tone: DraftTone }
    ): Promise<DraftReplyResult> => {
      if (!isOwner || !user) {
        throw new Error('Only the verified portfolio owner can rewrite client replies.');
      }
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/inquiries/humanize-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          subject: payload.subject,
          replyBody: payload.body,
          clientName: inquiry.name,
          ownerName: latestPortfolioRef.current.name,
          tone: payload.tone,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not humanize this reply right now.');
      }

      const rewritten: DraftReplyResult = {
        subject: String(data.subject ?? payload.subject),
        body: String(data.body ?? ''),
        draftedAt: String(
          data.draftedAt ??
            new Date().toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })
        ),
      };

      await saveInquiryReplyDraft(
        inquiry.id,
        {
          subject: rewritten.subject,
          body: rewritten.body,
          draftedAt: rewritten.draftedAt,
        },
        user
      );

      return rewritten;
    },
    [isOwner, user]
  );

  const handleApproveAndSendReply = async (
    inquiry: ContactInquiry,
    payload: { subject: string; body: string; ownerApproved: true }
  ): Promise<SendReplyResult> => {
    if (!isOwner || !user) {
      throw new Error('Only the verified portfolio owner can send client replies.');
    }
    const idToken = await user.getIdToken();
    const resp = await fetch('/api/inquiries/send-reply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        ownerApproved: payload.ownerApproved,
        toEmail: inquiry.email,
        clientName: inquiry.name,
        ownerName: latestPortfolioRef.current.name,
        subject: payload.subject,
        replyBody: payload.body,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data?.error || 'Unable to send approved reply.');
    }

    if (data.sent) {
      await markInquiryReplySent(
        inquiry.id,
        {
          subject: payload.subject,
          body: payload.body,
          sentVia: 'resend',
          sentAt: typeof data.sentAt === 'string' ? data.sentAt : undefined,
        },
        user
      );
      return {
        sent: true,
        sentVia: 'resend',
        sentAt: String(data.sentAt ?? ''),
      };
    }

    // Save latest approved draft text so owner can send via mailto without losing edits
    await saveInquiryReplyDraft(
      inquiry.id,
      { subject: payload.subject, body: payload.body },
      user
    );
    return {
      sent: false,
      sentVia: 'mailto',
      sentAt: String(data.sentAt ?? ''),
      deliveryFailed: Boolean(data.deliveryFailed),
      reason: typeof data.reason === 'string' ? data.reason : undefined,
    };
  };

  const handleMarkInquirySentManually = async (
    inquiryId: string,
    payload: { subject: string; body: string; sentVia: 'mailto' | 'manual' }
  ) => {
    if (!isOwner || !user) return;
    await markInquiryReplySent(inquiryId, payload, user);
  };

  const handleUpdateInquiryStatus = async (
    inquiryId: string,
    status: 'pending_approval' | 'rejected'
  ) => {
    if (!isOwner || !user) return;
    await updateInquiryReplyStatus(inquiryId, status, user);
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    if (!isOwner || !user) return;
    await deleteInquiry(inquiryId, user);
  };

  const handleAddClientFeedback = async (payload: {
    author: string;
    role: string;
    organization: string;
    projectName?: string;
    rating: number;
    quote: string;
  }) => {
    const saved = await submitClientFeedback(payload);
    setClientFeedback((prev) => {
      const next = [saved, ...prev];
      try {
        localStorage.setItem(CLIENT_FEEDBACK_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleDeleteClientFeedback = async (feedbackId: string) => {
    if (!isOwner || !user) return;
    await deleteClientFeedback(feedbackId, user);
    setClientFeedback((prev) => {
      const next = prev.filter((item) => item.id !== feedbackId);
      try {
        localStorage.setItem(CLIENT_FEEDBACK_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const useEditorialBentoSpans =
    activeCategory === 'All' && filteredProjects.length >= 5;

  const activeThemeConfig = ANIMATED_THEMES[animatedTheme];

  return (
    <div
      id="top"
      className="relative min-h-screen bg-[#FAFAFA] dark:bg-[#09090B] text-[#111214] dark:text-zinc-100 transition-colors duration-300"
    >
      {/* Live 4K Animated Studio Theme Backdrop */}
      <AnimatedThemeBackdrop
        theme={theme}
        animatedTheme={animatedTheme}
        motionEnabled={themeMotion}
      />

      <div className="relative z-10">
        {/* Top Navigation Bar */}
        <TopNav
          brandName={portfolio.name}
          onContactClick={() => scrollToSection('contact')}
          onBrandClick={() => {
            if (isOwner) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              setAuthModalOpen(true);
            }
          }}
          themeSwitcher={
            <ThemeQuickSwitcher
              compact
              theme={theme}
              onThemeChange={setTheme}
              animatedTheme={animatedTheme}
              onAnimatedThemeChange={setAnimatedTheme}
              motionEnabled={themeMotion}
              onMotionEnabledChange={setThemeMotion}
            />
          }
        />

        <main>
          {/* Split-Screen Editorial Hero */}
          <section ref={heroSectionRef} className="pt-12 pb-16 lg:pt-20 lg:pb-24">
            <div className="max-w-7xl mx-auto px-6 lg:px-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                {/* Left Column: Typographic Hierarchy */}
                <div
                  className={`${
                    portfolio.showPortrait !== false
                      ? 'lg:col-span-7'
                      : 'lg:col-span-10 max-w-4xl'
                  } flex flex-col justify-between gap-10 py-1`}
                >
                  <div className="space-y-6">
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      <span>{portfolio.role}</span>
                      <span
                        className="mx-2 text-zinc-300 dark:text-zinc-700"
                        aria-hidden="true"
                      >
                        ·
                      </span>
                      <span>{portfolio.location}</span>
                    </p>

                    <h1 className="font-display text-[clamp(2.5rem,4.4vw,4.1rem)] font-bold leading-[1.06] tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                      {portfolio.headline}
                    </h1>

                    <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                      {portfolio.lead}
                    </p>
                  </div>

                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => scrollToSection('work')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap cursor-pointer"
                      >
                        <span>Explore Selected Work</span>
                        <ArrowDownRight className="w-4 h-4" />
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openCustomize('profile', false)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap cursor-pointer"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          <span>Customize Portfolio</span>
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {portfolio.availability}
                    </p>
                  </div>
                </div>

                {/* Right Column: Matching-height 4K Studio Portrait with Parallax & Specular Tilt */}
                {portfolio.showPortrait !== false && (
                  <div className="lg:col-span-5">
                    <StudioTiltCard maxTilt={2.6} className="w-full h-full rounded-2xl">
                      <figure className="relative w-full h-full min-h-[380px] lg:min-h-[470px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 shadow-[0_18px_48px_-24px_rgba(17,18,20,0.22)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] ring-1 ring-inset ring-black/5 dark:ring-white/10">
                        <motion.div
                          style={
                            prefersReducedMotion
                              ? undefined
                              : { y: portraitParallaxY, scale: portraitParallaxScale }
                          }
                          className="w-full h-full will-change-transform"
                        >
                          <MediaFrame
                            src={portfolio.portraitUrl}
                            alt={`${portfolio.name} studio portrait`}
                            title={portfolio.name}
                            className="lg:h-full"
                            imgClassName="object-cover object-top"
                          />
                        </motion.div>
                        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/38 to-transparent px-5 pb-4 pt-12 text-xs text-zinc-100 z-10">
                          {portfolio.portraitCaption}
                        </figcaption>
                      </figure>
                    </StudioTiltCard>
                  </div>
                )}
              </div>

              {/* Full-Width Key Metrics Row Below Hero Split */}
              {portfolio.metrics.length > 0 && (
                <EditorialReveal delay={0.08}>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-8 mt-14 border-y border-zinc-200 dark:border-zinc-800">
                    {portfolio.metrics.map((metric) => (
                      <div key={metric.id} className="space-y-1.5">
                        <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 font-mono tabular-nums">
                          {metric.value}
                        </div>
                        <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                          {metric.label}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                          {metric.context}
                        </div>
                      </div>
                    ))}
                  </div>
                </EditorialReveal>
              )}
            </div>
          </section>

          {/* Subtle Editorial Marquee Divider */}
          <div
            aria-hidden="true"
            className="border-y border-zinc-200/80 dark:border-zinc-800/90 bg-white/80 dark:bg-[#121317]/80 backdrop-blur-md py-3.5 overflow-hidden select-none"
          >
            <div className="animate-editorial-marquee text-xs font-medium text-zinc-500 dark:text-zinc-400 tracking-wide">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center shrink-0">
                  {MARQUEE_ITEMS.map((item) => (
                    <span
                      key={`${dup}-${item}`}
                      className="inline-flex items-center"
                    >
                      <span className="px-6">{item}</span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Selected Work — Media-First Bento Grid */}
          <section id="work" className="py-20 lg:py-28 scroll-mt-16">
            <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Selected Work <span className="mx-1.5" aria-hidden="true">·</span>{' '}
                    <span className="font-mono tabular-nums">
                      {filteredProjects.length}{' '}
                      {filteredProjects.length === 1 ? 'Project' : 'Projects'}
                    </span>
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                    Full-stack web apps, APIs, and component systems.
                  </h2>
                </div>

                {/* Interactive Category Filter Control + Owner-Only CRUD Actions */}
                <div className="flex flex-wrap items-center gap-3 max-w-full">
                  <div
                    role="tablist"
                    aria-label="Filter projects by engagement scope"
                    className="flex items-center gap-1 p-1 bg-zinc-200/65 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl overflow-x-auto max-w-full"
                  >
                    {filterOptions.map((category) => {
                      const isActive = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => {
                            if (category !== activeCategory) {
                              setHasFilteredCategory(true);
                              setActiveCategory(category);
                            }
                          }}
                          className={`relative px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'text-[#111214] dark:text-zinc-100'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="work-category-pill"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 420, damping: 34 }
                              }
                              aria-hidden="true"
                              className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B1D24] shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{category}</span>
                        </button>
                      );
                    })}
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowScopeManager((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          showScopeManager
                            ? 'bg-[#111214] text-white border-[#111214] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                            : 'text-zinc-800 dark:text-zinc-100 bg-white dark:bg-[#121317] border-zinc-200 dark:border-zinc-800 hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400'
                        }`}
                      >
                        <Tags className="w-3.5 h-3.5" />
                        <span>Manage Scopes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCustomize('projects', true, null)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-xl hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Project</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {isOwner && showScopeManager && (
                <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#121317]/95 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                        Manage Engagement Scopes
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Create, rename, or remove categories shown in Selected Work.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowScopeManager(false);
                        setEditingScopeIdx(null);
                      }}
                      aria-label="Close engagement scopes manager"
                      className="self-start sm:self-auto inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Done</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {projectCategories.map((scopeName, idx) => {
                      const isEditing = editingScopeIdx === idx;
                      const usageCount = portfolio.projects.filter(
                        (p) => p.category === scopeName
                      ).length;
                      return (
                        <div
                          key={`${scopeName}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] text-xs"
                        >
                          {isEditing ? (
                            <>
                              <input
                                type="text"
                                value={editingScopeDraft}
                                onChange={(e) => setEditingScopeDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveScopeRename(idx);
                                  } else if (e.key === 'Escape') {
                                    setEditingScopeIdx(null);
                                  }
                                }}
                                aria-label="Rename engagement scope"
                                className="w-36 px-2 py-0.5 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 border border-[#2563EB] rounded focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveScopeRename(idx)}
                                aria-label="Save scope name"
                                className="p-1 text-emerald-600 dark:text-emerald-400 hover:opacity-80 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingScopeIdx(null)}
                                aria-label="Cancel rename"
                                className="p-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                {scopeName}
                              </span>
                              <span className="font-mono text-zinc-400 dark:text-zinc-500">
                                ({usageCount})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingScopeIdx(idx);
                                  setEditingScopeDraft(scopeName);
                                }}
                                aria-label={`Edit ${scopeName}`}
                                className="p-1 text-zinc-500 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              {projectCategories.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEngagementScope(scopeName)}
                                  aria-label={`Delete ${scopeName}`}
                                  className="p-1 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleAddEngagementScope}
                    className="flex flex-col sm:flex-row gap-2.5 max-w-md"
                  >
                    <input
                      type="text"
                      value={newScopeName}
                      onChange={(e) => setNewScopeName(e.target.value)}
                      placeholder="New custom engagement scope (e.g. Mobile Apps)"
                      className="flex-1 px-3 py-2 text-xs bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Scope</span>
                    </button>
                  </form>
                </div>
              )}

              <AnimatePresence mode="wait" initial={false}>
                {filteredProjects.length === 0 ? (
                  <motion.div
                    key={`empty-${activeCategory}`}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-12 text-center space-y-4"
                  >
                    <p className="text-base font-medium text-zinc-800 dark:text-zinc-200">
                      No projects match this category yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setHasFilteredCategory(true);
                        setActiveCategory('All');
                      }}
                      className="px-4 py-2 text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors cursor-pointer"
                    >
                      Show all projects
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`grid-${activeCategory}`}
                    variants={prefersReducedMotion ? undefined : BENTO_GRID_VARIANTS}
                    initial={prefersReducedMotion ? false : 'hidden'}
                    animate={
                      prefersReducedMotion || hasFilteredCategory
                        ? 'visible'
                        : undefined
                    }
                    whileInView={
                      prefersReducedMotion || hasFilteredCategory
                        ? undefined
                        : 'visible'
                    }
                    viewport={
                      prefersReducedMotion || hasFilteredCategory
                        ? undefined
                        : { once: true, amount: 0.08 }
                    }
                    exit={prefersReducedMotion ? undefined : 'exit'}
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                  >
                    {filteredProjects.map((project, index) => {
                      const isPrimaryShowcase =
                        useEditorialBentoSpans && index === 0;
                      const isWideRowCard = useEditorialBentoSpans && index === 3;

                      const spanClass = isPrimaryShowcase
                        ? 'md:col-span-2 lg:col-span-2 lg:row-span-2'
                        : isWideRowCard
                        ? 'md:col-span-2 lg:col-span-2'
                        : '';

                      const mediaHeightClass = isPrimaryShowcase
                        ? 'aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[380px]'
                        : isWideRowCard
                        ? 'aspect-[16/9]'
                        : 'aspect-[4/3]';

                      return (
                        <motion.div
                          key={project.id}
                          variants={
                            prefersReducedMotion ? undefined : BENTO_CARD_VARIANTS
                          }
                          className={`flex will-change-transform ${spanClass}`}
                        >
                          <StudioTiltCard
                            maxTilt={isPrimaryShowcase ? 2.1 : 3.2}
                            elevateOnHover
                            specularBorder
                            className="w-full rounded-2xl flex"
                          >
                            <article className="group relative w-full bg-white dark:bg-[#121317] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-zinc-300/80 dark:hover:border-zinc-700/80 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_12px_32px_-18px_rgba(17,18,20,0.12)] hover:shadow-[0_24px_48px_-14px_rgba(17,18,20,0.20),0_8px_20px_-8px_rgba(17,18,20,0.08)] dark:shadow-[0_18px_44px_-24px_rgba(0,0,0,0.75)] dark:hover:shadow-[0_30px_60px_-14px_rgba(0,0,0,0.9),0_12px_28px_-12px_rgba(0,0,0,0.72)] ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04]">
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/85 dark:via-white/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedProjectId(project.id)}
                                className="text-left flex flex-col flex-1 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
                              >
                                <div
                                  className={`w-full overflow-hidden ${mediaHeightClass}`}
                                >
                                  <MediaFrame
                                    src={project.imageUrl}
                                    alt={`${project.title} — ${project.subtitle}`}
                                    title={project.title}
                                    visualType={project.visualType}
                                    imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                                  />
                                </div>

                                <div className="p-6 flex flex-col justify-between gap-3 border-t border-zinc-100 dark:border-zinc-800/80">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-1.5 min-w-0">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        <span>{project.category}</span>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono tabular-nums">
                                          {project.year}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          {project.client}
                                        </span>
                                      </div>
                                      <h3
                                        className={`font-display font-bold tracking-tight text-[#111214] dark:text-zinc-100 group-hover:text-[var(--theme-accent)] transition-colors duration-200 ${
                                          isPrimaryShowcase ? 'text-2xl' : 'text-xl'
                                        }`}
                                      >
                                        {project.title}
                                      </h3>
                                    </div>

                                    <span
                                      aria-hidden="true"
                                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 group-hover:bg-[#111214] dark:group-hover:bg-zinc-100 group-hover:text-white dark:group-hover:text-zinc-950 group-hover:border-[#111214] dark:group-hover:border-zinc-100 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0 mt-1"
                                    >
                                      <ArrowUpRight className="w-4 h-4" />
                                    </span>
                                  </div>

                                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                                    {project.subtitle}
                                  </p>
                                </div>
                              </button>

                              {isOwner && (
                                <div className="px-6 py-3 border-t border-zinc-100 dark:border-zinc-800/80 bg-[#FAFAFA]/80 dark:bg-[#0D0E12]/80 flex items-center justify-between gap-2 text-xs">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCustomize('projects', false, project.id)
                                    }
                                    className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit Project</span>
                                  </button>

                                  {portfolio.projects.length > 1 && (
                                    confirmDeleteProjectId === project.id ? (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeleteProject(project.id)
                                          }
                                          className="font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                                        >
                                          Confirm Delete
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteProjectId(null)
                                          }
                                          className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteProjectId(project.id)
                                        }
                                        className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete</span>
                                      </button>
                                    )
                                  )}
                                </div>
                              )}
                            </article>
                          </StudioTiltCard>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* About, Principles & Capabilities */}
          <section
            id="about"
            className="py-20 lg:py-28 border-t border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-[#121317]/80 backdrop-blur-md scroll-mt-16"
          >
            <div className="max-w-7xl mx-auto px-6 lg:px-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
                {/* Left Column: Philosophy & Narrative */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      About &amp; Approach
                    </p>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => openCustomize('about', false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Edit About &amp; Tech</span>
                      </button>
                    )}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                    {portfolio.aboutHeading}
                  </h2>
                  <div className="space-y-4 text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {portfolio.aboutParagraphs.map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>

                  {/* Disciplined Capabilities Columns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-zinc-200 dark:border-zinc-800">
                    {portfolio.capabilities.map((cap, capIdx) => (
                      <div key={`${cap.group}-${capIdx}`} className="space-y-3">
                        <h3 className="font-display text-sm font-semibold text-[#111214] dark:text-zinc-100">
                          {cap.group}
                        </h3>
                        <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
                          {cap.items.map((item, itemIdx) => (
                            <li key={`${item}-${itemIdx}`}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Column: Editorial Numbered Principles */}
                <div className="lg:col-span-7 divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-b border-zinc-200 dark:border-zinc-800 lg:border-t-0 lg:border-b-0">
                  {portfolio.principles.map((principle, pIdx) => (
                    <div
                      key={`${principle.number}-${pIdx}`}
                      className="py-7 first:lg:pt-0 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6"
                    >
                      <div className="sm:col-span-2 font-mono text-sm text-[#2563EB] dark:text-blue-400 tabular-nums pt-0.5">
                        {principle.number}
                      </div>
                      <div className="sm:col-span-10 space-y-2">
                        <h3 className="font-display text-xl font-semibold tracking-tight text-[#111214] dark:text-zinc-100">
                          {principle.title}
                        </h3>
                        <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                          {principle.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <PortfolioAnalytics
                portfolio={portfolio}
                theme={theme}
                accentColor={
                  theme === 'dark'
                    ? activeThemeConfig.accentDark
                    : activeThemeConfig.accentLight
                }
              />
            </div>
          </section>

          {/* Education (School & College) & Certificates */}
          <CredentialsSection
            portfolio={portfolio}
            education={portfolio.education}
            certificates={portfolio.certificates}
            onAddEducation={
              isOwner ? () => openCustomize('education', true) : undefined
            }
            onAddCertificate={
              isOwner ? () => openCustomize('certificates', true) : undefined
            }
          />

          {/* Experience Timeline */}
          <section
            id="experience"
            className="py-20 lg:py-28 border-t border-zinc-200 dark:border-zinc-800 scroll-mt-16"
          >
            <div className="max-w-7xl mx-auto px-6 lg:px-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
                <div className="lg:col-span-4 space-y-4">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Experience
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                    {portfolio.experienceHeading ||
                      DEFAULT_PORTFOLIO.experienceHeading}
                  </h2>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => openCustomize('career', false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Edit Experience</span>
                    </button>
                  )}
                </div>

                <div className="lg:col-span-8 divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
                  {portfolio.experience.map((item) => (
                    <div
                      key={item.id}
                      className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
                    >
                      <div className="sm:col-span-3 font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {item.period}
                      </div>
                      <div className="sm:col-span-9 space-y-1.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                            {item.role}
                          </h3>
                          <span
                            className="text-zinc-400 dark:text-zinc-600"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            {item.company}
                          </span>
                          <span
                            className="text-zinc-300 dark:text-zinc-700"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {item.location}
                          </span>
                        </div>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {item.impact}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Client Feedback & Endorsements Section */}
          <ClientFeedbackSection
            testimonial={portfolio.testimonial}
            feedbackItems={clientFeedback}
            isOwner={isOwner}
            onSubmitFeedback={handleAddClientFeedback}
            onDeleteFeedback={isOwner ? handleDeleteClientFeedback : undefined}
            onUpdateFeaturedEndorsement={
              isOwner
                ? (nextTestimonial) =>
                    handleOwnerPortfolioChange({
                      ...portfolio,
                      testimonial: nextTestimonial,
                    })
                : undefined
            }
          />

          {/* Contact & Inquiry Section */}
          <ContactSection
            email={portfolio.email}
            phone={portfolio.phone}
            availability={portfolio.availability}
            location={portfolio.location}
            socials={portfolio.socials}
            customLinks={portfolio.customLinks}
            inquiries={isOwner ? inquiries : []}
            isOwner={isOwner}
            onSubmitInquiry={handleAddInquiry}
            onEditLinks={
              isOwner ? () => openCustomize('links', false) : undefined
            }
            onOpenReplyManager={isOwner ? openReplyManager : undefined}
          />
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-[#121317]/85 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  if (isOwner) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else {
                    setAuthModalOpen(true);
                  }
                }}
                className="font-medium text-zinc-800 dark:text-zinc-200 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                {portfolio.name}
              </a>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                © {new Date().getFullYear()}
              </span>
              <span aria-hidden="true">·</span>
              <span>{portfolio.location}</span>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <a
                href="#work"
                className="hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                Work
              </a>
              <a
                href="#about"
                className="hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                About
              </a>
              <a
                href="#credentials"
                className="hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                Credentials
              </a>
              <a
                href="#experience"
                className="hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                Experience
              </a>
              <a
                href="#feedback"
                className="hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                Feedback
              </a>

              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => openReplyManager()}
                    className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      AI Replies
                      {inquiries.filter(
                        (i) => i.replyStatus !== 'sent' && i.replyStatus !== 'rejected'
                      ).length > 0
                        ? ` (${
                            inquiries.filter(
                              (i) =>
                                i.replyStatus !== 'sent' &&
                                i.replyStatus !== 'rejected'
                            ).length
                          })`
                        : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCustomize('profile', false)}
                    className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Customize Portfolio</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOwnerSignOut}
                    className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </footer>

        {/* Case Study Lightbox Viewer */}
        <ProjectLightbox
          project={selectedProject}
          onClose={() => setSelectedProjectId(null)}
          onSelectAdjacent={handleSelectAdjacentProject}
          hasMultiple={
            (filteredProjects.length > 0 ? filteredProjects : portfolio.projects)
              .length > 1
          }
        />

        {/* Owner-Only Live Portfolio Customization Drawer */}
        {isOwner && (
          <CustomizeDrawer
            isOpen={customizeOpen}
            initialTab={customizeTab}
            autoOpenCreator={autoOpenCreator}
            focusProjectId={focusProjectId}
            onClose={() => {
              if (pendingCloudSyncRef.current) {
                if (saveTimerRef.current) {
                  window.clearTimeout(saveTimerRef.current);
                  saveTimerRef.current = null;
                }
                void persistPortfolioToCloud(latestPortfolioRef.current);
              }
              setCustomizeOpen(false);
              setAutoOpenCreator(false);
              setFocusProjectId(null);
            }}
            data={portfolio}
            onChange={handleOwnerPortfolioChange}
            onReset={handleResetPortfolio}
            theme={theme}
            onThemeChange={setTheme}
            animatedTheme={animatedTheme}
            onAnimatedThemeChange={setAnimatedTheme}
            themeMotion={themeMotion}
            onThemeMotionChange={setThemeMotion}
            showCharacter={showCharacter}
            onShowCharacterChange={setShowCharacter}
            ownerEmail={user?.email}
            onSignOut={handleOwnerSignOut}
            cloudSyncStatus={cloudSyncStatus}
            cloudSyncError={cloudSyncError}
            cloudSeeded={cloudSeeded}
            onSaveNow={() => void persistPortfolioToCloud(portfolio)}
          />
        )}

        {/* Owner-Only AI Reply Approval Manager */}
        {isOwner && (
          <AiReplyManager
            isOpen={replyManagerOpen}
            onClose={() => {
              setReplyManagerOpen(false);
              setReplyManagerInquiryId(null);
            }}
            inquiries={inquiries}
            initialInquiryId={replyManagerInquiryId}
            draftingIds={draftingInquiryIds}
            onDraftReply={handleDraftInquiryReply}
            onHumanizeReply={handleHumanizeInquiryReply}
            onSaveDraft={handleSaveInquiryDraft}
            onApproveAndSend={handleApproveAndSendReply}
            onMarkSentManually={handleMarkInquirySentManually}
            onUpdateStatus={handleUpdateInquiryStatus}
            onDeleteInquiry={handleDeleteInquiry}
          />
        )}

        {/* Owner Authentication Modal */}
        <OwnerAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          user={user}
          onOwnerAuthenticated={() => {
            if (!cloudSeeded && isPortfolioReadyForCloud(latestPortfolioRef.current)) {
              pendingCloudSyncRef.current = true;
              void persistPortfolioToCloud(latestPortfolioRef.current);
            }
            setCustomizeOpen(true);
          }}
        />

        {/* Animated Live 4K Partner AI Bot (Moving / Fixed via AuthLogin, Merged with Portfolio AI) */}
        <CursorCharacter
          enabled={portfolio.showAiCharacter ?? showCharacter}
          movementMode={portfolio.aiCharacterBehavior ?? 'moving'}
          themeId={animatedTheme}
          ownerName={portfolio.name}
          isChatOpen={chatOpen}
          isAiThinking={isAiThinking}
          onActivateChat={() => setChatOpen((prev) => !prev)}
          accentColor={
            theme === 'dark'
              ? activeThemeConfig.accentDark
              : activeThemeConfig.accentLight
          }
          accentSoft={activeThemeConfig.accentSoft}
          accentDeep={activeThemeConfig.accentDeep}
          partnerImage={activeThemeConfig.partnerImage}
          partnerName={activeThemeConfig.partnerName}
          partnerRole={activeThemeConfig.partnerRole}
        />

        {/* AI Portfolio Assistant & Client Contact Capture */}
        <PortfolioChatbot
          portfolio={portfolio}
          onSubmitInquiry={handleAddInquiry}
          isOpen={chatOpen}
          onOpenChange={setChatOpen}
          onThinkingChange={setIsAiThinking}
          hideTrigger={portfolio.showAiCharacter ?? showCharacter}
          partnerName={activeThemeConfig.partnerName}
          partnerRole={activeThemeConfig.partnerRole}
          partnerImage={activeThemeConfig.partnerImage}
          partnerGreeting={activeThemeConfig.partnerGreeting}
          accentColor={
            theme === 'dark'
              ? activeThemeConfig.accentDark
              : activeThemeConfig.accentLight
          }
          accentSoft={activeThemeConfig.accentSoft}
          accentDeep={activeThemeConfig.accentDeep}
        />
      </div>
    </div>
  );
}

export default App;
