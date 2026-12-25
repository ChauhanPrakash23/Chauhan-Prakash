export type AnimatedThemeId =
  | 'cobalt'
  | 'aurora'
  | 'solar'
  | 'crimson'
  | 'onepiece'
  | 'dragonball'
  | 'sololeveling'
  | 'demonslayer';

export const DEFAULT_PROJECT_CATEGORIES = [
  'Product Design',
  'Design Systems',
  'Web Engineering',
  'Brand & Editorial',
] as const;

export type ProjectCategory = string;

export interface ProjectMetric {
  value: string;
  label: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  subtitle: string;
  category: ProjectCategory;
  year: string;
  client: string;
  role: string;
  duration: string;
  teamSize?: string;
  imageUrl?: string;
  galleryImages?: string[];
  visualType?: 'photo' | 'specimen';
  summary: string;
  challenge: string;
  approach: string;
  outcome: string;
  deliverables: string[];
  languages?: string[];
  metrics: ProjectMetric[];
  liveUrl?: string;
  repoUrl?: string;
}

export interface MetricItem {
  id: string;
  value: string;
  label: string;
  context: string;
}

export interface ExperienceItem {
  id: string;
  period: string;
  role: string;
  company: string;
  location: string;
  impact: string;
}

export type EducationLevel =
  | 'College / University'
  | 'School'
  | 'Diploma / Bootcamp';

export interface EducationItem {
  id: string;
  level: EducationLevel;
  institution: string;
  degree: string;
  period: string;
  location: string;
  grade?: string;
  highlights?: string;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
  credentialId?: string;
  credentialUrl?: string;
  imageUrl?: string;
}

export interface CustomLinkItem {
  id: string;
  label: string;
  url: string;
}

export interface PrincipleItem {
  number: string;
  title: string;
  description: string;
}

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
  organization: string;
}

export interface ClientFeedbackItem {
  id: string;
  author: string;
  role: string;
  organization: string;
  projectName?: string;
  rating: number;
  quote: string;
  submittedAt: string;
  isFeatured?: boolean;
}

export interface SocialLinks {
  github: string;
  linkedin: string;
  dribbble: string;
  twitter: string;
}

export interface PortfolioData {
  name: string;
  role: string;
  location: string;
  availability: string;
  headline: string;
  lead: string;
  portraitUrl: string;
  portraitCaption: string;
  showPortrait?: boolean;
  aiCharacterBehavior?: 'moving' | 'fixed';
  showAiCharacter?: boolean;
  email: string;
  phone: string;
  aboutHeading: string;
  aboutParagraphs: string[];
  capabilities: {
    group: string;
    items: string[];
  }[];
  principles: PrincipleItem[];
  metrics: MetricItem[];
  projectCategories?: string[];
  projects: PortfolioProject[];
  education: EducationItem[];
  certificates: CertificateItem[];
  experienceHeading?: string;
  experience: ExperienceItem[];
  testimonial: TestimonialItem;
  socials: SocialLinks;
  customLinks: CustomLinkItem[];
}

export type InquiryReplyStatus = 'pending_approval' | 'sent' | 'rejected';

export type InquiryReplyChannel = 'resend' | 'mailto' | 'manual';

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  scope: string;
  message: string;
  source?: 'chatbot' | 'contact-form';
  chatContext?: string;
  replyStatus?: InquiryReplyStatus;
  aiDraftSubject?: string;
  aiDraftBody?: string;
  draftedAt?: string;
  sentAt?: string;
  sentVia?: InquiryReplyChannel;
  ownerNote?: string;
  submittedAt: string;
}
