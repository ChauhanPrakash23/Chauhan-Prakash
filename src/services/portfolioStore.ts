import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isVerifiedOwner } from '../firebase';
import { DEFAULT_PORTFOLIO } from '../data/defaultPortfolio';
import type {
  CertificateItem,
  ClientFeedbackItem,
  ContactInquiry,
  EducationItem,
  ExperienceItem,
  PortfolioData,
  PortfolioProject,
} from '../types/portfolio';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';

const MAIN_PORTFOLIO_ID = 'main';
const PORTFOLIO_DOC_PATH = `portfolios/${MAIN_PORTFOLIO_ID}`;
const PROJECTS_PATH = `${PORTFOLIO_DOC_PATH}/projects`;
const CERTIFICATES_PATH = `${PORTFOLIO_DOC_PATH}/certificates`;
const CLIENT_FEEDBACK_PATH = `${PORTFOLIO_DOC_PATH}/clientFeedback`;
const INQUIRIES_PATH = 'inquiries';

const ALLOWED_EDU_LEVELS = new Set([
  'College / University',
  'School',
  'Diploma / Bootcamp',
]);

function sanitizeDocId(rawId: string, prefix: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function clampNonEmptyStr(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeOptionalStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function isPortfolioReadyForCloud(data: PortfolioData): boolean {
  const email = data.email.trim();
  const hasValidEmail =
    email.length >= 3 &&
    email.length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  return (
    data.name.trim().length > 0 &&
    data.headline.trim().length > 0 &&
    hasValidEmail &&
    data.projects.every((p) => p.title.trim().length > 0) &&
    data.certificates.every(
      (c) => c.title.trim().length > 0 && c.issuer.trim().length > 0
    )
  );
}

function sanitizeEducationList(list: EducationItem[]): EducationItem[] {
  return list.slice(0, 25).map((edu, index) => {
    const clean: EducationItem = {
      id: sanitizeDocId(edu.id || `edu-${index + 1}`, 'edu'),
      level: ALLOWED_EDU_LEVELS.has(edu.level)
        ? edu.level
        : 'College / University',
      institution: clampStr(edu.institution, 200, 'Institution'),
      degree: clampStr(edu.degree, 200, 'Program'),
      period: clampStr(edu.period, 60, ''),
      location: clampStr(edu.location, 160, ''),
    };
    const grade = sanitizeOptionalStr(edu.grade, 60);
    const highlights = sanitizeOptionalStr(edu.highlights, 1000);
    if (grade) clean.grade = grade;
    if (highlights) clean.highlights = highlights;
    return clean;
  });
}

function sanitizeExperienceList(list: ExperienceItem[]): ExperienceItem[] {
  return list.slice(0, 25).map((exp, index) => ({
    id: sanitizeDocId(exp.id || `exp-${index + 1}`, 'exp'),
    period: clampStr(exp.period, 60, ''),
    role: clampStr(exp.role, 160, ''),
    company: clampStr(exp.company, 160, ''),
    location: clampStr(exp.location, 160, ''),
    impact: clampStr(exp.impact, 1000, ''),
  }));
}

function buildPortfolioDocPayload(data: PortfolioData, ownerUid: string) {
  return {
    ownerUid,
    name: clampNonEmptyStr(data.name, 120, DEFAULT_PORTFOLIO.name),
    role: clampStr(data.role, 160),
    location: clampStr(data.location, 160),
    availability: clampStr(data.availability, 240),
    headline: clampNonEmptyStr(data.headline, 300, DEFAULT_PORTFOLIO.headline),
    lead: clampStr(data.lead, 1500),
    portraitUrl: clampStr(data.portraitUrl, 345000),
    portraitCaption: clampStr(data.portraitCaption, 240),
    showPortrait: data.showPortrait !== false,
    aiCharacterBehavior:
      data.aiCharacterBehavior === 'fixed' ? 'fixed' : 'moving',
    showAiCharacter: data.showAiCharacter !== false,
    email: clampNonEmptyStr(data.email, 160, DEFAULT_PORTFOLIO.email),
    phone: clampStr(data.phone, 40),
    aboutHeading: clampStr(data.aboutHeading, 240),
    aboutParagraphs: (Array.isArray(data.aboutParagraphs) ? data.aboutParagraphs : [])
      .slice(0, 12)
      .map((p) => clampStr(p, 2000)),
    capabilities: (Array.isArray(data.capabilities) ? data.capabilities : [])
      .slice(0, 12)
      .map((cap) => ({
        group: clampStr(cap?.group, 120),
        items: (Array.isArray(cap?.items) ? cap.items : [])
          .slice(0, 30)
          .map((item) => clampStr(item, 100)),
      })),
    principles: (Array.isArray(data.principles) ? data.principles : [])
      .slice(0, 10)
      .map((pr) => ({
        number: clampStr(pr?.number, 20),
        title: clampStr(pr?.title, 160),
        description: clampStr(pr?.description, 800),
      })),
    metrics: (Array.isArray(data.metrics) ? data.metrics : [])
      .slice(0, 8)
      .map((m, idx) => ({
        id: sanitizeDocId(m?.id || `m-${idx + 1}`, 'm'),
        value: clampStr(m?.value, 60),
        label: clampStr(m?.label, 120),
        context: clampStr(m?.context, 240),
      })),
    projectCategories: (
      Array.isArray(data.projectCategories) && data.projectCategories.length > 0
        ? data.projectCategories
        : DEFAULT_PORTFOLIO.projectCategories ?? []
    )
      .map((cat) => clampStr(cat, 80).trim())
      .filter(Boolean)
      .filter((cat, idx, arr) => arr.findIndex((c) => c.toLowerCase() === cat.toLowerCase()) === idx)
      .slice(0, 20),
    education: sanitizeEducationList(
      Array.isArray(data.education) ? data.education : []
    ),
    experienceHeading: clampStr(
      data.experienceHeading ?? DEFAULT_PORTFOLIO.experienceHeading,
      240
    ),
    experience: sanitizeExperienceList(
      Array.isArray(data.experience) ? data.experience : []
    ),
    testimonial: {
      quote: clampStr(data.testimonial?.quote, 1200),
      author: clampStr(data.testimonial?.author, 120),
      role: clampStr(data.testimonial?.role, 160),
      organization: clampStr(data.testimonial?.organization, 160),
    },
    socials: {
      github: clampStr(data.socials?.github, 500),
      linkedin: clampStr(data.socials?.linkedin, 500),
      dribbble: clampStr(data.socials?.dribbble, 500),
      twitter: clampStr(data.socials?.twitter, 500),
    },
    customLinks: (Array.isArray(data.customLinks) ? data.customLinks : [])
      .slice(0, 30)
      .map((lnk, idx) => ({
        id: sanitizeDocId(lnk?.id || `link-${idx + 1}`, 'link'),
        label: clampStr(lnk?.label, 100),
        url: clampStr(lnk?.url, 500),
      })),
    updatedAt: serverTimestamp(),
  };
}

function buildProjectDocPayload(
  project: PortfolioProject,
  order: number,
  ownerUid: string
) {
  const payload: Record<string, unknown> = {
    ownerUid,
    order,
    title: clampNonEmptyStr(project.title, 160, 'Untitled Project'),
    subtitle: clampStr(project.subtitle, 320),
    category: clampNonEmptyStr(project.category, 80, 'Product Design'),
    year: clampStr(project.year, 20),
    client: clampStr(project.client, 140),
    role: clampStr(project.role, 140),
    duration: clampStr(project.duration, 60),
    visualType: project.visualType === 'specimen' ? 'specimen' : 'photo',
    summary: clampStr(project.summary, 1500),
    challenge: clampStr(project.challenge, 2000),
    approach: clampStr(project.approach, 2000),
    outcome: clampStr(project.outcome, 2000),
    deliverables: (Array.isArray(project.deliverables) ? project.deliverables : [])
      .slice(0, 20)
      .map((d) => clampStr(d, 120))
      .filter(Boolean),
    languages: (Array.isArray(project.languages) ? project.languages : [])
      .slice(0, 20)
      .map((lang) => clampStr(lang, 60))
      .filter(Boolean),
    metrics: (Array.isArray(project.metrics) ? project.metrics : [])
      .slice(0, 8)
      .map((m) => ({
        value: clampStr(m?.value, 60),
        label: clampStr(m?.label, 120),
      })),
    galleryImages: (Array.isArray(project.galleryImages) ? project.galleryImages : [])
      .slice(0, 4)
      .map((img) => clampStr(img, 345000))
      .filter(Boolean),
    updatedAt: serverTimestamp(),
  };

  const teamSize = sanitizeOptionalStr(project.teamSize, 60);
  const imageUrl = sanitizeOptionalStr(project.imageUrl, 345000);
  const liveUrl = sanitizeOptionalStr(project.liveUrl, 500);
  const repoUrl = sanitizeOptionalStr(project.repoUrl, 500);

  if (teamSize) payload.teamSize = teamSize;
  if (imageUrl) payload.imageUrl = imageUrl;
  if (liveUrl) payload.liveUrl = liveUrl;
  if (repoUrl) payload.repoUrl = repoUrl;

  return payload;
}

function buildCertificateDocPayload(
  cert: CertificateItem,
  order: number,
  ownerUid: string
) {
  const payload: Record<string, unknown> = {
    ownerUid,
    order,
    title: clampNonEmptyStr(cert.title, 200, 'Certificate'),
    issuer: clampNonEmptyStr(cert.issuer, 160, 'Issuer'),
    year: clampStr(cert.year, 20),
    updatedAt: serverTimestamp(),
  };

  const credentialId = sanitizeOptionalStr(cert.credentialId, 120);
  const credentialUrl = sanitizeOptionalStr(cert.credentialUrl, 500);
  const imageUrl = sanitizeOptionalStr(cert.imageUrl, 345000);

  if (credentialId) payload.credentialId = credentialId;
  if (credentialUrl) payload.credentialUrl = credentialUrl;
  if (imageUrl) payload.imageUrl = imageUrl;

  return payload;
}

export interface FetchPortfolioResult {
  portfolio: PortfolioData | null;
  exists: boolean;
  projectIds: string[];
  certificateIds: string[];
}

function hydratePortfolioFromSnapshots(
  profileSnap: DocumentSnapshot<DocumentData>,
  projectDocs: QueryDocumentSnapshot<DocumentData>[],
  certDocs: QueryDocumentSnapshot<DocumentData>[]
): FetchPortfolioResult {
  if (!profileSnap.exists()) {
    return {
      portfolio: null,
      exists: false,
      projectIds: [],
      certificateIds: [],
    };
  }

  const raw = profileSnap.data();
  const projects: PortfolioProject[] = projectDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      title: String(d.title ?? ''),
      subtitle: String(d.subtitle ?? ''),
      category:
        typeof d.category === 'string' && d.category.trim().length > 0
          ? d.category.trim()
          : 'Product Design',
      year: String(d.year ?? ''),
      client: String(d.client ?? ''),
      role: String(d.role ?? ''),
      duration: String(d.duration ?? ''),
      teamSize: typeof d.teamSize === 'string' ? d.teamSize : undefined,
      imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
      galleryImages: Array.isArray(d.galleryImages) ? d.galleryImages : undefined,
      visualType: d.visualType === 'specimen' ? 'specimen' : 'photo',
      summary: String(d.summary ?? ''),
      challenge: String(d.challenge ?? ''),
      approach: String(d.approach ?? ''),
      outcome: String(d.outcome ?? ''),
      deliverables: Array.isArray(d.deliverables) ? d.deliverables : [],
      languages: Array.isArray(d.languages)
        ? d.languages.filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
        : undefined,
      metrics: Array.isArray(d.metrics) ? d.metrics : [],
      liveUrl: typeof d.liveUrl === 'string' ? d.liveUrl : undefined,
      repoUrl: typeof d.repoUrl === 'string' ? d.repoUrl : undefined,
    };
  });

  const certificates: CertificateItem[] = certDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      title: String(d.title ?? ''),
      issuer: String(d.issuer ?? ''),
      year: String(d.year ?? ''),
      credentialId:
        typeof d.credentialId === 'string' ? d.credentialId : undefined,
      credentialUrl:
        typeof d.credentialUrl === 'string' ? d.credentialUrl : undefined,
      imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
    };
  });

  const portfolio: PortfolioData = {
    ...DEFAULT_PORTFOLIO,
    name: String(raw.name ?? DEFAULT_PORTFOLIO.name),
    role: String(raw.role ?? DEFAULT_PORTFOLIO.role),
    location: String(raw.location ?? DEFAULT_PORTFOLIO.location),
    availability: String(raw.availability ?? DEFAULT_PORTFOLIO.availability),
    headline: String(raw.headline ?? DEFAULT_PORTFOLIO.headline),
    lead: String(raw.lead ?? DEFAULT_PORTFOLIO.lead),
    portraitUrl: String(raw.portraitUrl ?? DEFAULT_PORTFOLIO.portraitUrl),
    portraitCaption: String(
      raw.portraitCaption ?? DEFAULT_PORTFOLIO.portraitCaption
    ),
    showPortrait:
      typeof raw.showPortrait === 'boolean'
        ? raw.showPortrait
        : DEFAULT_PORTFOLIO.showPortrait,
    aiCharacterBehavior:
      raw.aiCharacterBehavior === 'fixed' ? 'fixed' : 'moving',
    showAiCharacter:
      typeof raw.showAiCharacter === 'boolean'
        ? raw.showAiCharacter
        : DEFAULT_PORTFOLIO.showAiCharacter,
    email:
      !raw.email ||
      raw.email === 'hello@prakashchauhan.studio' ||
      raw.email === 'hello@meeranair.studio'
        ? DEFAULT_PORTFOLIO.email
        : String(raw.email),
    phone: String(raw.phone ?? DEFAULT_PORTFOLIO.phone),
    aboutHeading: String(raw.aboutHeading ?? DEFAULT_PORTFOLIO.aboutHeading),
    aboutParagraphs: Array.isArray(raw.aboutParagraphs)
      ? raw.aboutParagraphs
      : DEFAULT_PORTFOLIO.aboutParagraphs,
    capabilities: Array.isArray(raw.capabilities)
      ? raw.capabilities
      : DEFAULT_PORTFOLIO.capabilities,
    principles: Array.isArray(raw.principles)
      ? raw.principles
      : DEFAULT_PORTFOLIO.principles,
    metrics: Array.isArray(raw.metrics)
      ? raw.metrics
      : DEFAULT_PORTFOLIO.metrics,
    projectCategories:
      Array.isArray(raw.projectCategories) && raw.projectCategories.length > 0
        ? raw.projectCategories
            .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
            .map((c) => c.trim())
        : DEFAULT_PORTFOLIO.projectCategories,
    education: Array.isArray(raw.education)
      ? raw.education
      : DEFAULT_PORTFOLIO.education,
    experienceHeading:
      typeof raw.experienceHeading === 'string' && raw.experienceHeading.trim()
        ? raw.experienceHeading
        : DEFAULT_PORTFOLIO.experienceHeading,
    experience: Array.isArray(raw.experience)
      ? raw.experience
      : DEFAULT_PORTFOLIO.experience,
    testimonial:
      raw.testimonial && typeof raw.testimonial === 'object'
        ? {
            quote: String(raw.testimonial.quote ?? ''),
            author: String(raw.testimonial.author ?? ''),
            role: String(raw.testimonial.role ?? ''),
            organization: String(raw.testimonial.organization ?? ''),
          }
        : DEFAULT_PORTFOLIO.testimonial,
    socials:
      raw.socials && typeof raw.socials === 'object'
        ? {
            github: String(raw.socials.github ?? ''),
            linkedin: String(raw.socials.linkedin ?? ''),
            dribbble: String(raw.socials.dribbble ?? ''),
            twitter: String(raw.socials.twitter ?? ''),
          }
        : DEFAULT_PORTFOLIO.socials,
    customLinks: Array.isArray(raw.customLinks)
      ? raw.customLinks
      : DEFAULT_PORTFOLIO.customLinks,
    projects: projects.length > 0 ? projects : DEFAULT_PORTFOLIO.projects,
    certificates,
  };

  return {
    portfolio,
    exists: true,
    projectIds: projects.map((p) => p.id),
    certificateIds: certificates.map((c) => c.id),
  };
}

export async function fetchLivePortfolio(): Promise<FetchPortfolioResult> {
  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'portfolios', MAIN_PORTFOLIO_ID));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, PORTFOLIO_DOC_PATH);
  }

  if (!profileSnap.exists()) {
    return {
      portfolio: null,
      exists: false,
      projectIds: [],
      certificateIds: [],
    };
  }

  let projectsSnap;
  try {
    projectsSnap = await getDocs(
      query(collection(db, PROJECTS_PATH), orderBy('order', 'asc'), limit(50))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PROJECTS_PATH);
  }

  let certsSnap;
  try {
    certsSnap = await getDocs(
      query(collection(db, CERTIFICATES_PATH), orderBy('order', 'asc'), limit(50))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CERTIFICATES_PATH);
  }

  return hydratePortfolioFromSnapshots(
    profileSnap,
    projectsSnap.docs,
    certsSnap.docs
  );
}

export function subscribeLivePortfolio(
  onUpdate: (result: FetchPortfolioResult) => void,
  onError?: (error: unknown) => void
): () => void {
  let unsubscribed = false;
  let fallbackTriggered = false;
  let syncToken = 0;

  const handleStreamError = (err: unknown) => {
    if (unsubscribed) return;
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    // If the live stream fails transiently, fall back once to unary reads
    if (!fallbackTriggered) {
      fallbackTriggered = true;
      void fetchLivePortfolio()
        .then((res) => {
          if (!unsubscribed) onUpdate(res);
        })
        .catch(() => {
          // Ignore secondary fallback errors; caller still receives non-transient errors
        });
    }

    if (code !== 'unavailable') {
      onError?.(err);
    }
  };

  // Keep only a single Listen stream on portfolios/main and hydrate subcollections via unary getDocs
  const unsubProfile = onSnapshot(
    doc(db, 'portfolios', MAIN_PORTFOLIO_ID),
    (profileSnap) => {
      if (unsubscribed) return;
      const currentToken = ++syncToken;

      if (!profileSnap.exists()) {
        onUpdate({
          portfolio: null,
          exists: false,
          projectIds: [],
          certificateIds: [],
        });
        return;
      }

      void Promise.all([
        getDocs(
          query(collection(db, PROJECTS_PATH), orderBy('order', 'asc'), limit(50))
        ),
        getDocs(
          query(
            collection(db, CERTIFICATES_PATH),
            orderBy('order', 'asc'),
            limit(50)
          )
        ),
      ])
        .then(([projectsSnap, certsSnap]) => {
          if (unsubscribed || currentToken !== syncToken) return;
          onUpdate(
            hydratePortfolioFromSnapshots(
              profileSnap,
              projectsSnap.docs,
              certsSnap.docs
            )
          );
        })
        .catch((err) => {
          if (!unsubscribed) onError?.(err);
        });
    },
    handleStreamError
  );

  return () => {
    unsubscribed = true;
    unsubProfile();
  };
}

export async function saveLivePortfolio(
  data: PortfolioData,
  user: User | null,
  previousProjectIds: string[],
  previousCertificateIds: string[]
): Promise<{ projectIds: string[]; certificateIds: string[] }> {
  if (!isVerifiedOwner(user) || !user) {
    throw new Error('Only the verified owner can publish portfolio changes.');
  }

  const mainRef = doc(db, 'portfolios', MAIN_PORTFOLIO_ID);
  try {
    await setDoc(mainRef, buildPortfolioDocPayload(data, user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PORTFOLIO_DOC_PATH);
  }

  const subOps: Array<{
    apply: (batch: ReturnType<typeof writeBatch>) => void;
    path: string;
  }> = [];

  const nextProjectIds: string[] = [];
  data.projects.slice(0, 50).forEach((project, idx) => {
    const cleanId = sanitizeDocId(project.id, 'project');
    nextProjectIds.push(cleanId);
    const ref = doc(db, PROJECTS_PATH, cleanId);
    const payload = buildProjectDocPayload(project, idx, user.uid);
    subOps.push({
      path: `${PROJECTS_PATH}/${cleanId}`,
      apply: (batch) => batch.set(ref, payload),
    });
  });

  for (const oldId of previousProjectIds) {
    if (!nextProjectIds.includes(oldId)) {
      const ref = doc(db, PROJECTS_PATH, oldId);
      subOps.push({
        path: `${PROJECTS_PATH}/${oldId}`,
        apply: (batch) => batch.delete(ref),
      });
    }
  }

  const nextCertIds: string[] = [];
  data.certificates.slice(0, 50).forEach((cert, idx) => {
    const cleanId = sanitizeDocId(cert.id, 'cert');
    nextCertIds.push(cleanId);
    const ref = doc(db, CERTIFICATES_PATH, cleanId);
    const payload = buildCertificateDocPayload(cert, idx, user.uid);
    subOps.push({
      path: `${CERTIFICATES_PATH}/${cleanId}`,
      apply: (batch) => batch.set(ref, payload),
    });
  });

  for (const oldId of previousCertificateIds) {
    if (!nextCertIds.includes(oldId)) {
      const ref = doc(db, CERTIFICATES_PATH, oldId);
      subOps.push({
        path: `${CERTIFICATES_PATH}/${oldId}`,
        apply: (batch) => batch.delete(ref),
      });
    }
  }

  // Chunk subcollection writes <= 10 ops per batch to stay well under per-request rule read limits
  for (let i = 0; i < subOps.length; i += 10) {
    const chunk = subOps.slice(i, i + 10);
    const batch = writeBatch(db);
    for (const op of chunk) {
      op.apply(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path ?? PORTFOLIO_DOC_PATH);
    }
  }

  // Bump updatedAt after subcollection batches commit so listeners hydrate the complete set
  if (subOps.length > 0) {
    try {
      await updateDoc(mainRef, { updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, PORTFOLIO_DOC_PATH);
    }
  }

  return {
    projectIds: nextProjectIds,
    certificateIds: nextCertIds,
  };
}

function hydrateInquiry(
  docSnap: QueryDocumentSnapshot<DocumentData>
): ContactInquiry {
  const d = docSnap.data();
  const replyStatus =
    d.replyStatus === 'sent' || d.replyStatus === 'rejected'
      ? d.replyStatus
      : 'pending_approval';
  const source = d.source === 'chatbot' ? 'chatbot' : 'contact-form';
  const sentVia =
    d.sentVia === 'resend' || d.sentVia === 'mailto' || d.sentVia === 'manual'
      ? d.sentVia
      : undefined;
  return {
    id: docSnap.id,
    name: String(d.name ?? ''),
    email: String(d.email ?? ''),
    scope: String(d.scope ?? 'Full-Stack Web App'),
    message: String(d.message ?? ''),
    source,
    chatContext:
      typeof d.chatContext === 'string' && d.chatContext.trim()
        ? d.chatContext
        : undefined,
    replyStatus,
    aiDraftSubject:
      typeof d.aiDraftSubject === 'string' ? d.aiDraftSubject : undefined,
    aiDraftBody: typeof d.aiDraftBody === 'string' ? d.aiDraftBody : undefined,
    draftedAt: typeof d.draftedAt === 'string' ? d.draftedAt : undefined,
    sentAt: typeof d.sentAt === 'string' ? d.sentAt : undefined,
    sentVia,
    ownerNote: typeof d.ownerNote === 'string' ? d.ownerNote : undefined,
    submittedAt: String(d.submittedAt ?? ''),
  };
}

export async function submitFirestoreInquiry(payload: {
  name: string;
  email: string;
  scope: string;
  message: string;
  source?: 'chatbot' | 'contact-form';
  chatContext?: string;
}): Promise<ContactInquiry> {
  const id = `inq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const submittedAt = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const cleanContext = sanitizeOptionalStr(payload.chatContext?.trim(), 1500);
  const record: Record<string, unknown> = {
    name: clampStr(payload.name.trim(), 120, 'Visitor'),
    email: clampStr(payload.email.trim(), 160),
    scope: clampStr(payload.scope.trim(), 80, 'Product Design'),
    message: clampStr(payload.message.trim(), 2500),
    source: payload.source === 'chatbot' ? 'chatbot' : 'contact-form',
    replyStatus: 'pending_approval',
    submittedAt: clampStr(submittedAt, 40),
    createdAt: serverTimestamp(),
  };
  if (cleanContext) {
    record.chatContext = cleanContext;
  }

  try {
    await setDoc(doc(db, INQUIRIES_PATH, id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${INQUIRIES_PATH}/${id}`);
  }

  return {
    id,
    name: String(record.name),
    email: String(record.email),
    scope: String(record.scope),
    message: String(record.message),
    source: record.source as 'chatbot' | 'contact-form',
    chatContext: cleanContext,
    replyStatus: 'pending_approval',
    submittedAt,
  };
}

export async function fetchOwnerInquiries(
  user: User | null
): Promise<ContactInquiry[]> {
  if (!isVerifiedOwner(user)) return [];

  try {
    const snap = await getDocs(
      query(
        collection(db, INQUIRIES_PATH),
        orderBy('createdAt', 'desc'),
        limit(50)
      )
    );
    return snap.docs.map(hydrateInquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, INQUIRIES_PATH);
  }
}

export function subscribeOwnerInquiries(
  user: User | null,
  onUpdate: (inquiries: ContactInquiry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (!isVerifiedOwner(user)) {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    query(
      collection(db, INQUIRIES_PATH),
      orderBy('createdAt', 'desc'),
      limit(50)
    ),
    (snap) => {
      onUpdate(snap.docs.map(hydrateInquiry));
    },
    (err) => onError?.(err)
  );
}

export async function saveInquiryReplyDraft(
  inquiryId: string,
  draft: {
    subject: string;
    body: string;
    ownerNote?: string;
    draftedAt?: string;
  },
  user: User | null
): Promise<void> {
  if (!isVerifiedOwner(user)) {
    throw new Error('Only the verified owner can manage AI reply drafts.');
  }
  const cleanId = sanitizeDocId(inquiryId, 'inq');
  const payload: Record<string, unknown> = {
    aiDraftSubject: clampStr(draft.subject.trim(), 180),
    aiDraftBody: clampStr(draft.body.trim(), 4000),
    draftedAt: clampStr(
      draft.draftedAt ?? new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
      60
    ),
    replyStatus: 'pending_approval',
  };
  if (typeof draft.ownerNote === 'string') {
    payload.ownerNote = clampStr(draft.ownerNote.trim(), 500);
  }
  try {
    await updateDoc(doc(db, INQUIRIES_PATH, cleanId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${INQUIRIES_PATH}/${cleanId}`
    );
  }
}

export async function markInquiryReplySent(
  inquiryId: string,
  details: {
    subject: string;
    body: string;
    sentVia: 'resend' | 'mailto' | 'manual';
    sentAt?: string;
  },
  user: User | null
): Promise<void> {
  if (!isVerifiedOwner(user)) {
    throw new Error('Only the verified owner can approve and mark replies as sent.');
  }
  const cleanId = sanitizeDocId(inquiryId, 'inq');
  const payload = {
    aiDraftSubject: clampStr(details.subject.trim(), 180),
    aiDraftBody: clampStr(details.body.trim(), 4000),
    replyStatus: 'sent' as const,
    sentVia: details.sentVia,
    sentAt: clampStr(
      details.sentAt ?? new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
      60
    ),
  };
  try {
    await updateDoc(doc(db, INQUIRIES_PATH, cleanId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${INQUIRIES_PATH}/${cleanId}`
    );
  }
}

export async function updateInquiryReplyStatus(
  inquiryId: string,
  status: 'pending_approval' | 'rejected',
  user: User | null
): Promise<void> {
  if (!isVerifiedOwner(user)) {
    throw new Error('Only the verified owner can update inquiry reply status.');
  }
  const cleanId = sanitizeDocId(inquiryId, 'inq');
  try {
    await updateDoc(doc(db, INQUIRIES_PATH, cleanId), {
      replyStatus: status,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${INQUIRIES_PATH}/${cleanId}`
    );
  }
}

export async function deleteInquiry(
  inquiryId: string,
  user: User | null
): Promise<void> {
  if (!isVerifiedOwner(user)) {
    throw new Error('Only the verified owner can delete inquiries.');
  }
  const cleanId = sanitizeDocId(inquiryId, 'inq');
  try {
    await deleteDoc(doc(db, INQUIRIES_PATH, cleanId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${INQUIRIES_PATH}/${cleanId}`
    );
  }
}

export async function fetchClientFeedback(): Promise<ClientFeedbackItem[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, CLIENT_FEEDBACK_PATH),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
    );
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const rawRating = Number(d.rating ?? 5);
      const rating = Number.isFinite(rawRating)
        ? Math.min(5, Math.max(1, Math.round(rawRating)))
        : 5;
      return {
        id: docSnap.id,
        author: String(d.author ?? 'Client'),
        role: String(d.role ?? ''),
        organization: String(d.organization ?? ''),
        projectName:
          typeof d.projectName === 'string' && d.projectName.trim()
            ? d.projectName
            : undefined,
        rating,
        quote: String(d.quote ?? ''),
        submittedAt: String(d.submittedAt ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CLIENT_FEEDBACK_PATH);
  }
}

export async function submitClientFeedback(payload: {
  author: string;
  role: string;
  organization: string;
  projectName?: string;
  rating: number;
  quote: string;
}): Promise<ClientFeedbackItem> {
  const id = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const submittedAt = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const rating = Math.min(5, Math.max(1, Math.round(payload.rating || 5)));

  const record: Record<string, unknown> = {
    author: clampNonEmptyStr(payload.author, 120, 'Client'),
    role: clampNonEmptyStr(payload.role, 160, 'Client Partner'),
    organization: clampNonEmptyStr(payload.organization, 160, 'Partner Team'),
    rating,
    quote: clampNonEmptyStr(payload.quote, 1200, 'Great collaboration.'),
    submittedAt: clampStr(submittedAt, 40, submittedAt),
    createdAt: serverTimestamp(),
  };

  const cleanProject = sanitizeOptionalStr(payload.projectName?.trim(), 140);
  if (cleanProject) {
    record.projectName = cleanProject;
  }

  try {
    await setDoc(doc(db, CLIENT_FEEDBACK_PATH, id), record);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${CLIENT_FEEDBACK_PATH}/${id}`
    );
  }

  return {
    id,
    author: String(record.author),
    role: String(record.role),
    organization: String(record.organization),
    projectName: cleanProject,
    rating,
    quote: String(record.quote),
    submittedAt,
  };
}

export async function deleteClientFeedback(
  feedbackId: string,
  user: User | null
): Promise<void> {
  if (!isVerifiedOwner(user)) {
    throw new Error('Only the verified owner can remove client feedback.');
  }
  const cleanId = sanitizeDocId(feedbackId, 'fb');
  try {
    await deleteDoc(doc(db, CLIENT_FEEDBACK_PATH, cleanId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${CLIENT_FEEDBACK_PATH}/${cleanId}`
    );
  }
}
