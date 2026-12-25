import type { AnimatedThemeId } from '../types/portfolio';
import onepieceArt from '../assets/images/onepiece_pirate_captain_1797491775461.jpg';
import dragonballArt from '../assets/images/dragonball_saiyan_aura_1797491773388.jpg';
import sololevelingArt from '../assets/images/sololeveling_shadow_monarch_1797491772879.jpg';
import demonslayerArt from '../assets/images/demonslayer_hinokami_flame_1797491775072.jpg';
import zoroPartnerArt from '../assets/images/onepiece_zoro_partner_1797492845856.jpg';
import vegetaPartnerArt from '../assets/images/dragonball_vegeta_partner_1797492849135.jpg';
import igrisPartnerArt from '../assets/images/sololeveling_igris_partner_1797492847624.jpg';
import nezukoPartnerArt from '../assets/images/demonslayer_nezuko_partner_1797492849760.jpg';

export type ThemeEffectMode =
  | 'constellation'
  | 'ocean'
  | 'aura'
  | 'shadow'
  | 'flame';

export interface AnimatedThemeConfig {
  id: AnimatedThemeId;
  group: 'anime' | 'studio';
  effectMode: ThemeEffectMode;
  label: string;
  description: string;
  characterImage?: string;
  characterAlt?: string;
  partnerName?: string;
  partnerRole?: string;
  partnerImage?: string;
  partnerGreeting?: string;
  accentLight: string;
  accentDark: string;
  accentSoft: string;
  accentDeep: string;
  swatchClass: string;
  lightOrbs: [string, string, string];
  darkOrbs: [string, string, string];
  particleLight: string;
  particleDark: string;
  secondaryParticleLight?: string;
  secondaryParticleDark?: string;
}

export const ANIMATED_THEMES: Record<AnimatedThemeId, AnimatedThemeConfig> = {
  onepiece: {
    id: 'onepiece',
    group: 'anime',
    effectMode: 'ocean',
    label: 'One Piece · Grand Line',
    description: 'Straw Hat captain, Zoro AI & ocean swells',
    characterImage: onepieceArt,
    characterAlt: 'Straw Hat pirate captain standing on a ship prow across Grand Line waves',
    partnerName: 'Roronoa Zoro',
    partnerRole: 'First Mate · Portfolio AI',
    partnerImage: zoroPartnerArt,
    partnerGreeting: 'First mate standing by. Ask about projects, skills, or chart a new inquiry.',
    accentLight: '#0284C7',
    accentDark: '#38BDF8',
    accentSoft: '#FDE047',
    accentDeep: '#0369A1',
    swatchClass: 'from-[#38BDF8] via-[#0284C7] to-[#F59E0B]',
    lightOrbs: [
      'rgba(2, 132, 199, 0.16)',
      'rgba(245, 158, 11, 0.12)',
      'rgba(14, 165, 233, 0.11)',
    ],
    darkOrbs: [
      'rgba(14, 165, 233, 0.26)',
      'rgba(245, 158, 11, 0.16)',
      'rgba(3, 105, 161, 0.22)',
    ],
    particleLight: '2, 132, 199',
    particleDark: '56, 189, 248',
    secondaryParticleLight: '217, 119, 6',
    secondaryParticleDark: '251, 191, 36',
  },
  dragonball: {
    id: 'dragonball',
    group: 'anime',
    effectMode: 'aura',
    label: 'Dragon Ball · Saiyan Ki',
    description: 'Super Saiyan aura, Vegeta AI & ki arcs',
    characterImage: dragonballArt,
    characterAlt: 'Super Saiyan warrior surrounded by blazing golden ki aura and lightning arcs',
    partnerName: 'Vegeta',
    partnerRole: 'Saiyan Tactician · Portfolio AI',
    partnerImage: vegetaPartnerArt,
    partnerGreeting: 'Ask about top engineering feats, design systems, or send your project brief.',
    accentLight: '#EA580C',
    accentDark: '#FBBF24',
    accentSoft: '#FEF08A',
    accentDeep: '#C2410C',
    swatchClass: 'from-[#FDE047] via-[#F97316] to-[#DC2626]',
    lightOrbs: [
      'rgba(245, 158, 11, 0.17)',
      'rgba(234, 88, 12, 0.13)',
      'rgba(251, 191, 36, 0.12)',
    ],
    darkOrbs: [
      'rgba(251, 191, 36, 0.26)',
      'rgba(249, 115, 22, 0.22)',
      'rgba(234, 179, 8, 0.16)',
    ],
    particleLight: '234, 88, 12',
    particleDark: '251, 191, 36',
    secondaryParticleLight: '217, 119, 6',
    secondaryParticleDark: '254, 240, 138',
  },
  sololeveling: {
    id: 'sololeveling',
    group: 'anime',
    effectMode: 'shadow',
    label: 'Solo Leveling · Monarch',
    description: 'Shadow Monarch, Igris AI & abyssal mana',
    characterImage: sololevelingArt,
    characterAlt: 'Shadow Monarch hunter with twin violet daggers and swirling shadow mist',
    partnerName: 'Igris',
    partnerRole: 'Shadow Commander · Portfolio AI',
    partnerImage: igrisPartnerArt,
    partnerGreeting: 'At your command. Ask about technical architecture, credentials, or send a note.',
    accentLight: '#7C3AED',
    accentDark: '#A855F7',
    accentSoft: '#C4B5FD',
    accentDeep: '#5B21B6',
    swatchClass: 'from-[#38BDF8] via-[#7C3AED] to-[#312E81]',
    lightOrbs: [
      'rgba(124, 58, 237, 0.15)',
      'rgba(59, 130, 246, 0.11)',
      'rgba(91, 33, 182, 0.10)',
    ],
    darkOrbs: [
      'rgba(168, 85, 247, 0.26)',
      'rgba(56, 189, 248, 0.16)',
      'rgba(91, 33, 182, 0.24)',
    ],
    particleLight: '124, 58, 237',
    particleDark: '168, 85, 247',
    secondaryParticleLight: '37, 99, 235',
    secondaryParticleDark: '96, 165, 250',
  },
  demonslayer: {
    id: 'demonslayer',
    group: 'anime',
    effectMode: 'flame',
    label: 'Demon Slayer · Hinokami',
    description: 'Hinokami Kagura flame, Nezuko AI & water mist',
    characterImage: demonslayerArt,
    characterAlt: 'Demon slayer swordsman unleashing Hinokami solar fire and water mist currents',
    partnerName: 'Nezuko',
    partnerRole: 'Hinokami Partner · Portfolio AI',
    partnerImage: nezukoPartnerArt,
    partnerGreeting: 'Here to help! Ask about case studies, experience, or share your project idea.',
    accentLight: '#DC2626',
    accentDark: '#F87171',
    accentSoft: '#FCA5A5',
    accentDeep: '#991B1B',
    swatchClass: 'from-[#FB7185] via-[#DC2626] to-[#0D9488]',
    lightOrbs: [
      'rgba(220, 38, 38, 0.14)',
      'rgba(249, 115, 22, 0.11)',
      'rgba(13, 148, 136, 0.09)',
    ],
    darkOrbs: [
      'rgba(239, 68, 68, 0.24)',
      'rgba(249, 115, 22, 0.18)',
      'rgba(45, 212, 191, 0.14)',
    ],
    particleLight: '220, 38, 38',
    particleDark: '248, 113, 113',
    secondaryParticleLight: '13, 148, 136',
    secondaryParticleDark: '45, 212, 191',
  },
  cobalt: {
    id: 'cobalt',
    group: 'studio',
    effectMode: 'constellation',
    label: 'Cobalt Studio',
    description: 'Architectural blue light waves & precision mesh',
    accentLight: '#2563EB',
    accentDark: '#3B82F6',
    accentSoft: '#93C5FD',
    accentDeep: '#1D4ED8',
    swatchClass: 'from-[#60A5FA] via-[#2563EB] to-[#1E40AF]',
    lightOrbs: [
      'rgba(37, 99, 235, 0.14)',
      'rgba(56, 189, 248, 0.12)',
      'rgba(99, 102, 241, 0.08)',
    ],
    darkOrbs: [
      'rgba(59, 130, 246, 0.24)',
      'rgba(14, 165, 233, 0.18)',
      'rgba(99, 102, 241, 0.14)',
    ],
    particleLight: '37, 99, 235',
    particleDark: '96, 165, 250',
  },
  aurora: {
    id: 'aurora',
    group: 'studio',
    effectMode: 'constellation',
    label: 'Aurora Drift',
    description: 'Glacier teal & sapphire atmospheric curtains',
    accentLight: '#0D9488',
    accentDark: '#2DD4BF',
    accentSoft: '#99F6E4',
    accentDeep: '#0F766E',
    swatchClass: 'from-[#2DD4BF] via-[#0D9488] to-[#0284C7]',
    lightOrbs: [
      'rgba(13, 148, 136, 0.15)',
      'rgba(2, 132, 199, 0.12)',
      'rgba(16, 185, 129, 0.10)',
    ],
    darkOrbs: [
      'rgba(45, 212, 191, 0.22)',
      'rgba(14, 165, 233, 0.20)',
      'rgba(16, 185, 129, 0.15)',
    ],
    particleLight: '13, 148, 136',
    particleDark: '45, 212, 191',
  },
  solar: {
    id: 'solar',
    group: 'studio',
    effectMode: 'constellation',
    label: 'Solar Atelier',
    description: 'Warm architectural gold & sunlit caustics',
    accentLight: '#D97706',
    accentDark: '#F59E0B',
    accentSoft: '#FDE68A',
    accentDeep: '#B45309',
    swatchClass: 'from-[#FBBF24] via-[#D97706] to-[#B45309]',
    lightOrbs: [
      'rgba(217, 119, 6, 0.15)',
      'rgba(245, 158, 11, 0.12)',
      'rgba(234, 88, 12, 0.08)',
    ],
    darkOrbs: [
      'rgba(245, 158, 11, 0.22)',
      'rgba(234, 88, 12, 0.16)',
      'rgba(251, 191, 36, 0.14)',
    ],
    particleLight: '217, 119, 6',
    particleDark: '251, 191, 36',
  },
  crimson: {
    id: 'crimson',
    group: 'studio',
    effectMode: 'constellation',
    label: 'Editorial Crimson',
    description: 'Gallery spotlight sweeps in cinnabar & rose',
    accentLight: '#E11D48',
    accentDark: '#FB7185',
    accentSoft: '#FECDD3',
    accentDeep: '#BE123C',
    swatchClass: 'from-[#FB7185] via-[#E11D48] to-[#9F1239]',
    lightOrbs: [
      'rgba(225, 29, 72, 0.13)',
      'rgba(244, 63, 94, 0.10)',
      'rgba(249, 115, 22, 0.07)',
    ],
    darkOrbs: [
      'rgba(244, 63, 94, 0.23)',
      'rgba(225, 29, 72, 0.17)',
      'rgba(251, 113, 133, 0.13)',
    ],
    particleLight: '225, 29, 72',
    particleDark: '251, 113, 133',
  },
};

export const ANIME_THEME_LIST: AnimatedThemeConfig[] = [
  ANIMATED_THEMES.onepiece,
  ANIMATED_THEMES.dragonball,
  ANIMATED_THEMES.sololeveling,
  ANIMATED_THEMES.demonslayer,
];

export const STUDIO_THEME_LIST: AnimatedThemeConfig[] = [
  ANIMATED_THEMES.cobalt,
  ANIMATED_THEMES.aurora,
  ANIMATED_THEMES.solar,
  ANIMATED_THEMES.crimson,
];

export const ANIMATED_THEME_LIST: AnimatedThemeConfig[] = [
  ...ANIME_THEME_LIST,
  ...STUDIO_THEME_LIST,
];
