export type CurrencyCode = 'EUR' | 'XOF' | 'CAD';

export type ListingStatus = 'brouillon' | 'publiee' | 'vendue';

export type MissionStatus = 'active' | 'completed' | 'skipped';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  region: string;
  defaultDailyGoal: number;
  goalPresets: number[];
  quickGainPresets: number[];
  platforms: string[];
  paymentHint: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  EUR: {
    code: 'EUR',
    symbol: '€',
    label: 'EUR €',
    region: 'Europe',
    defaultDailyGoal: 40,
    goalPresets: [25, 40, 60, 100],
    quickGainPresets: [10, 20, 35, 50],
    platforms: ['Vinted', 'Leboncoin', 'Facebook', 'WhatsApp', 'TikTok'],
    paymentHint: 'Wero / virement instantané / espèces',
  },
  XOF: {
    code: 'XOF',
    symbol: 'FCFA',
    label: 'XOF FCFA',
    region: "Afrique de l'Ouest",
    defaultDailyGoal: 15000,
    goalPresets: [10000, 15000, 25000, 50000],
    quickGainPresets: [2500, 5000, 10000, 20000],
    platforms: ['WhatsApp', 'Facebook', 'TikTok', 'CoinAfrique'],
    paymentHint: 'Wave / Orange Money / MTN MoMo',
  },
  CAD: {
    code: 'CAD',
    symbol: '$',
    label: 'CAD $',
    region: 'Canada',
    defaultDailyGoal: 50,
    goalPresets: [30, 50, 80, 120],
    quickGainPresets: [15, 25, 45, 75],
    platforms: ['Kijiji', 'Facebook', 'WhatsApp', 'TikTok'],
    paymentHint: 'Virement Interac / comptant',
  },
};

export interface PublishPlatformInfo {
  id: string;
  name: string;
  subtitle: string;
  category: 'social' | 'marketplace';
  getUrl: (prefillText: string) => string;
  actionLabel: string;
}

export function getPublishPlatforms(currency: CurrencyCode): PublishPlatformInfo[] {
  const encoded = (text: string) => encodeURIComponent(text);
  const common: PublishPlatformInfo[] = [
    {
      id: 'WhatsApp',
      name: 'WhatsApp',
      subtitle: 'Statut WhatsApp, listes de diffusion & groupes locaux',
      category: 'social',
      getUrl: (text) => `https://wa.me/?text=${encoded(text)}`,
      actionLabel: 'Ouvrir WhatsApp avec texte pré-rempli',
    },
    {
      id: 'Facebook',
      name: 'Facebook',
      subtitle: 'Facebook Marketplace & groupes d’achat-vente locaux',
      category: 'social',
      getUrl: () => 'https://www.facebook.com/marketplace/create/item',
      actionLabel: 'Ouvrir Facebook Marketplace',
    },
    {
      id: 'TikTok',
      name: 'TikTok',
      subtitle: 'Vidéo courte ou carrousel photo haute visibilité',
      category: 'social',
      getUrl: () => 'https://www.tiktok.com/upload',
      actionLabel: 'Ouvrir TikTok Studio / Publication',
    },
    {
      id: 'YouTube',
      name: 'YouTube',
      subtitle: 'YouTube Shorts & présentation produit rapide',
      category: 'social',
      getUrl: () => 'https://studio.youtube.com',
      actionLabel: 'Ouvrir YouTube Studio',
    },
  ];

  if (currency === 'EUR') {
    common.push(
      {
        id: 'Vinted',
        name: 'Vinted',
        subtitle: 'Mode, chaussures, accessoires & électronique légère',
        category: 'marketplace',
        getUrl: () => 'https://www.vinted.fr/items/new',
        actionLabel: 'Ouvrir Vinted (Déposer un article)',
      },
      {
        id: 'Leboncoin',
        name: 'Leboncoin',
        subtitle: 'Petites annonces locales partout en France',
        category: 'marketplace',
        getUrl: () => 'https://www.leboncoin.fr/deposer-une-annonce',
        actionLabel: 'Ouvrir Leboncoin (Déposer)',
      }
    );
  } else if (currency === 'XOF') {
    common.push(
      {
        id: 'CoinAfrique',
        name: 'CoinAfrique',
        subtitle: 'Marketplace leader en Afrique de l’Ouest',
        category: 'marketplace',
        getUrl: () => 'https://www.coinafrique.com',
        actionLabel: 'Ouvrir CoinAfrique',
      },
      {
        id: 'Expat-Dakar',
        name: 'Expat-Dakar / Sites locaux',
        subtitle: 'Annonces rapides Côte d’Ivoire / Sénégal / Bénin',
        category: 'marketplace',
        getUrl: () => 'https://www.expat-dakar.com',
        actionLabel: 'Ouvrir le site d’annonces',
      }
    );
  } else {
    common.push({
      id: 'Kijiji',
      name: 'Kijiji',
      subtitle: 'Petites annonces locales au Canada & Québec',
      category: 'marketplace',
      getUrl: () => 'https://www.kijiji.ca/p-post-ad.html',
      actionLabel: 'Ouvrir Kijiji (Publier)',
    });
  }

  return common;
}

export const DIGITAL_SKILL_PRESETS = [
  'Agent commercial / Prospection B2B',
  'Closing & prise de rendez-vous WhatsApp',
  'Community Management (TikTok / Facebook)',
  'Montage vidéo court (Reels / TikTok / Shorts)',
  'Design Canva (affiches, flyers, miniatures)',
  'Rédaction d’annonces & fiches produits',
  'Création de boutique WhatsApp / E-commerce',
  'Support client & modération',
  'Photographie produit smartphone',
  'Bricolage / Livraison / Services locaux',
] as const;

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('fr-FR').format(safe);
  if (currency === 'EUR') return `${formatted} €`;
  if (currency === 'XOF') return `${formatted} FCFA`;
  return `${formatted} $ CA`;
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLast7Days(): Array<{ dateKey: string; shortLabel: string; fullLabel: string }> {
  const days: Array<{ dateKey: string; shortLabel: string; fullLabel: string }> = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const shortLabel = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
    const fullLabel = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
    days.push({
      dateKey: getTodayDateKey(d),
      shortLabel: shortLabel.charAt(0).toUpperCase() + shortLabel.slice(1),
      fullLabel,
    });
  }
  return days;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  dailyGoal: number;
  onboardingCompleted: boolean;
  skills?: string[];
  digitalFocus?: string;
  bioNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Listing {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  suggestedPrice: number;
  currency: CurrencyCode;
  platform: string;
  platforms?: string[];
  strategySummary?: string;
  status: ListingStatus;
  hasPhoto: boolean;
  boostApplied: boolean;
  publishedAtMs: number;
  createdAtMs: number;
}

export interface MicroMission {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  estimatedGain: number;
  currency: CurrencyCode;
  durationMinutes: number;
  zeroBudget: boolean;
  copyMessage: string;
  steps: string[];
  status: MissionStatus;
  dateKey: string;
  createdAtMs: number;
}

export interface GainEntry {
  id: string;
  ownerId: string;
  amount: number;
  currency: CurrencyCode;
  source: string;
  note: string;
  dateKey: string;
  createdAtMs: number;
}

export interface SalesStrategy {
  positioning: string;
  photoChecklist: string[];
  bestTiming: string;
  negotiationReply: string;
  summaryText: string;
}

export interface AdEstimateResult {
  title: string;
  suggestedPrice: number;
  priceRange: string;
  recommendedPlatform: string;
  platforms: string[];
  description: string;
  quickTip: string;
  currency: CurrencyCode;
  strategy?: SalesStrategy;
}

export interface BoostProposal {
  boostedTitle: string;
  discountPercent: number;
  newPrice: number;
  boostedDescription: string;
  reason: string;
  platformTips?: string[];
}

export interface PublishKit {
  platformName: string;
  copyTitle: string;
  copyBody: string;
  copyHashtags: string;
  copyFirstComment: string;
  photoVideoTips: string[];
  steps: string[];
  visibilityBoostTip: string;
}

export interface CareerKit {
  profileHeadline: string;
  readyBio: string;
  serviceOffer: string;
  roadmapSteps: string[];
  executiveScript: string;
  objectionTips: string[];
}

export interface GeneratedMissionDraft {
  title: string;
  category: string;
  estimatedGain: number;
  durationMinutes: number;
  steps: string[];
  copyMessage: string;
  zeroBudget: boolean;
  currency: CurrencyCode;
}

export const ONBOARDING_EXAMPLES = [
  {
    id: 'ecouteurs',
    label: 'Écouteurs',
    subtitle: 'Écouteurs sans fil Bluetooth',
    prompt: 'Écouteurs sans fil Bluetooth avec boîtier de charge, très bon état, utilisés 6 mois',
    image: '/src/assets/images/example_headphones_1796865593906.jpg',
  },
  {
    id: 'baskets',
    label: 'Paire de baskets',
    subtitle: 'Baskets en cuir pointure 42',
    prompt: 'Paire de baskets en cuir blanc et vert, pointure 42, portées 3 fois, propres sans défaut',
    image: '/src/assets/images/example_sneakers_1796865592669.jpg',
  },
  {
    id: 'telephone',
    label: 'Ancien téléphone',
    subtitle: 'Smartphone 128 Go débloqué',
    prompt: 'Ancien smartphone 128 Go débloqué tout opérateur, batterie 88%, écran intact avec câble',
    image: '/src/assets/images/example_smartphone_1796865592845.jpg',
  },
] as const;
