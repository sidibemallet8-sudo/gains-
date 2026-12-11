import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  LogOut,
  Plus,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  AdEstimateResult,
  CURRENCIES,
  CurrencyCode,
  GainEntry,
  GeneratedMissionDraft,
  getTodayDateKey,
  Listing,
  MicroMission,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingImmediate } from './components/OnboardingImmediate';
import { TodayTab } from './components/TodayTab';
import { VenteExpressTab } from './components/VenteExpressTab';
import { MesGainsTab } from './components/MesGainsTab';
import { QuickGainModal } from './components/QuickGainModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type TabKey = 'today' | 'vente' | 'gains';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function GainsJourShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [guestMode, setGuestMode] = useState(false);

  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [dailyGoal, setDailyGoal] = useState<number>(CURRENCIES.EUR.defaultDailyGoal);
  const [skills, setSkills] = useState<string[]>([]);
  const [digitalFocus, setDigitalFocus] = useState<string>('');
  const [bioNote, setBioNote] = useState<string>('');
  const [onboardingDone, setOnboardingDone] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [quickGainOpen, setQuickGainOpen] = useState(false);

  const [listings, setListings] = useState<Listing[]>([]);
  const [missions, setMissions] = useState<MicroMission[]>([]);
  const [gains, setGains] = useState<GainEntry[]>([]);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        setGuestMode(false);
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setCurrency(data.currency);
            setDailyGoal(data.dailyGoal);
            setSkills(Array.isArray(data.skills) ? data.skills : []);
            setDigitalFocus(typeof data.digitalFocus === 'string' ? data.digitalFocus : '');
            setBioNote(typeof data.bioNote === 'string' ? data.bioNote : '');
            setOnboardingDone(Boolean(data.onboardingCompleted));
          } else {
            setOnboardingDone(false);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
        } finally {
          setProfileLoaded(true);
        }
      } else {
        setProfileLoaded(true);
      }
    });
    return unsub;
  }, []);

  // 2. Live Firestore listeners (strictly gated on authReady && user?.uid)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      if (!guestMode) {
        setListings([]);
        setMissions([]);
        setGains([]);
      }
      return;
    }

    const qListings = query(
      collection(db, 'listings'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubListings = onSnapshot(
      qListings,
      (snap) => {
        const rows: Listing[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            title: String(data.title),
            description: String(data.description || ''),
            suggestedPrice: Number(data.suggestedPrice),
            currency: (data.currency as CurrencyCode) || 'EUR',
            platform: String(data.platform || 'Leboncoin'),
            platforms: Array.isArray(data.platforms) ? data.platforms.map(String) : undefined,
            strategySummary:
              typeof data.strategySummary === 'string' ? data.strategySummary : undefined,
            status: data.status as Listing['status'],
            hasPhoto: Boolean(data.hasPhoto),
            boostApplied: Boolean(data.boostApplied),
            publishedAtMs: Number(data.publishedAtMs || 0),
            createdAtMs: toMs(data.createdAt),
          };
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setListings(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'listings')
    );

    const qMissions = query(
      collection(db, 'missions'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubMissions = onSnapshot(
      qMissions,
      (snap) => {
        const rows: MicroMission[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            title: String(data.title),
            category: String(data.category),
            estimatedGain: Number(data.estimatedGain),
            currency: (data.currency as CurrencyCode) || 'EUR',
            durationMinutes: Number(data.durationMinutes),
            zeroBudget: Boolean(data.zeroBudget),
            copyMessage: String(data.copyMessage),
            steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
            status: data.status as MicroMission['status'],
            dateKey: String(data.dateKey),
            createdAtMs: toMs(data.createdAt),
          };
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMissions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'missions')
    );

    const qGains = query(
      collection(db, 'gains'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubGains = onSnapshot(
      qGains,
      (snap) => {
        const rows: GainEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId),
            amount: Number(data.amount),
            currency: (data.currency as CurrencyCode) || 'EUR',
            source: String(data.source),
            note: String(data.note || ''),
            dateKey: String(data.dateKey),
            createdAtMs: toMs(data.createdAt),
          };
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setGains(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gains')
    );

    return () => {
      unsubListings();
      unsubMissions();
      unsubGains();
    };
  }, [authReady, uid, guestMode]);

  // Save user profile helper
  const saveUserProfile = async (
    targetUser: User,
    nextCurrency: CurrencyCode,
    nextGoal: number,
    completed: boolean,
    extraSkills?: { skills: string[]; digitalFocus: string; bioNote: string }
  ) => {
    const userRef = doc(db, 'users', targetUser.uid);
    const nextSkills = extraSkills ? extraSkills.skills : skills;
    const nextFocus = extraSkills ? extraSkills.digitalFocus : digitalFocus;
    const nextBio = extraSkills ? extraSkills.bioNote : bioNote;

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        await updateDoc(userRef, {
          displayName: (targetUser.displayName || 'Utilisateur').slice(0, 100),
          currency: nextCurrency,
          dailyGoal: nextGoal,
          onboardingCompleted: completed,
          skills: nextSkills.slice(0, 12),
          digitalFocus: nextFocus.slice(0, 160),
          bioNote: nextBio.slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          uid: targetUser.uid,
          displayName: (targetUser.displayName || 'Utilisateur').slice(0, 100),
          email: (targetUser.email || '').slice(0, 150),
          currency: nextCurrency,
          dailyGoal: nextGoal,
          onboardingCompleted: completed,
          skills: nextSkills.slice(0, 12),
          digitalFocus: nextFocus.slice(0, 160),
          bioNote: nextBio.slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setCurrency(nextCurrency);
      setDailyGoal(nextGoal);
      setSkills(nextSkills);
      setDigitalFocus(nextFocus);
      setBioNote(nextBio);
      setOnboardingDone(completed);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${targetUser.uid}`);
    }
  };

  const handleSaveSkillsProfile = async (payload: {
    skills: string[];
    digitalFocus: string;
    bioNote: string;
  }) => {
    setSkills(payload.skills);
    setDigitalFocus(payload.digitalFocus);
    setBioNote(payload.bioNote);
    if (user) {
      await saveUserProfile(user, currency, dailyGoal, true, payload);
    }
  };

  const handleOnboardingGoogleFinish = async (
    chosenCurrency: CurrencyCode,
    chosenGoal: number,
    savedAd?: AdEstimateResult | null
  ) => {
    let activeUser = user;
    if (!activeUser) {
      const cred = await signInWithGoogle();
      activeUser = cred.user;
    }
    await saveUserProfile(activeUser, chosenCurrency, chosenGoal, true);

    if (savedAd) {
      try {
        await addDoc(collection(db, 'listings'), {
          ownerId: activeUser.uid,
          title: savedAd.title.slice(0, 140),
          description: savedAd.description.slice(0, 1500),
          suggestedPrice: savedAd.suggestedPrice,
          currency: chosenCurrency,
          platform: savedAd.recommendedPlatform.slice(0, 60),
          platforms: savedAd.platforms?.slice(0, 8) || [savedAd.recommendedPlatform],
          status: 'brouillon',
          hasPhoto: false,
          boostApplied: false,
          publishedAtMs: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'listings');
      }
    }
  };

  const handleContinueGuest = (
    chosenCurrency: CurrencyCode,
    chosenGoal: number,
    savedAd?: AdEstimateResult | null
  ) => {
    setCurrency(chosenCurrency);
    setDailyGoal(chosenGoal);
    setGuestMode(true);
    setOnboardingDone(true);
    if (savedAd) {
      setListings((prev) => [
        {
          id: `local_${Date.now()}`,
          ownerId: 'guest',
          title: savedAd.title,
          description: savedAd.description,
          suggestedPrice: savedAd.suggestedPrice,
          currency: chosenCurrency,
          platform: savedAd.recommendedPlatform,
          platforms: savedAd.platforms || [savedAd.recommendedPlatform],
          status: 'brouillon',
          hasPhoto: false,
          boostApplied: false,
          publishedAtMs: 0,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }
  };

  // Missions handlers
  const handleSaveGeneratedMissions = async (drafts: GeneratedMissionDraft[]) => {
    const dateKey = getTodayDateKey();
    if (user) {
      for (const m of drafts) {
        try {
          await addDoc(collection(db, 'missions'), {
            ownerId: user.uid,
            title: m.title.slice(0, 140),
            category: m.category.slice(0, 60),
            estimatedGain: m.estimatedGain,
            currency: m.currency,
            durationMinutes: m.durationMinutes,
            zeroBudget: m.zeroBudget,
            copyMessage: m.copyMessage.slice(0, 1500),
            steps: m.steps.slice(0, 6),
            status: 'active',
            dateKey,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'missions');
        }
      }
    } else {
      const localRows: MicroMission[] = drafts.map((m, idx) => ({
        id: `local_m_${Date.now()}_${idx}`,
        ownerId: 'guest',
        title: m.title,
        category: m.category,
        estimatedGain: m.estimatedGain,
        currency: m.currency,
        durationMinutes: m.durationMinutes,
        zeroBudget: m.zeroBudget,
        copyMessage: m.copyMessage,
        steps: m.steps,
        status: 'active',
        dateKey,
        createdAtMs: Date.now() + idx,
      }));
      setMissions((prev) => [...localRows, ...prev]);
    }
  };

  const handleLogGain = async (payload: {
    amount: number;
    source: string;
    note: string;
    gainCurrency?: CurrencyCode;
  }) => {
    const dateKey = getTodayDateKey();
    const curr = payload.gainCurrency || currency;
    if (user) {
      try {
        await addDoc(collection(db, 'gains'), {
          ownerId: user.uid,
          amount: payload.amount,
          currency: curr,
          source: payload.source.slice(0, 100),
          note: payload.note.slice(0, 200),
          dateKey,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'gains');
      }
    } else {
      setGains((prev) => [
        {
          id: `local_g_${Date.now()}`,
          ownerId: 'guest',
          amount: payload.amount,
          currency: curr,
          source: payload.source,
          note: payload.note,
          dateKey,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }
  };

  const handleCompleteMission = async (mission: MicroMission) => {
    if (user) {
      try {
        await updateDoc(doc(db, 'missions', mission.id), {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `missions/${mission.id}`);
      }
    } else {
      setMissions((prev) =>
        prev.map((m) => (m.id === mission.id ? { ...m, status: 'completed' } : m))
      );
    }

    if (mission.estimatedGain > 0) {
      await handleLogGain({
        amount: mission.estimatedGain,
        source: 'Micro-service',
        note: mission.title,
        gainCurrency: mission.currency,
      });
    }
  };

  const handleSkipMission = async (mission: MicroMission) => {
    if (user) {
      try {
        await updateDoc(doc(db, 'missions', mission.id), {
          status: 'skipped',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `missions/${mission.id}`);
      }
    } else {
      setMissions((prev) =>
        prev.map((m) => (m.id === mission.id ? { ...m, status: 'skipped' } : m))
      );
    }
  };

  // Listings handlers
  const handleCreateListing = async (payload: {
    title: string;
    description: string;
    suggestedPrice: number;
    currency: CurrencyCode;
    platform: string;
    platforms: string[];
    strategySummary?: string;
    status: 'brouillon' | 'publiee';
    hasPhoto: boolean;
  }): Promise<Listing> => {
    const pubMs = payload.status === 'publiee' ? Date.now() : 0;
    if (user) {
      try {
        const docPayload: Record<string, unknown> = {
          ownerId: user.uid,
          title: payload.title,
          description: payload.description,
          suggestedPrice: payload.suggestedPrice,
          currency: payload.currency,
          platform: payload.platform,
          platforms: payload.platforms.slice(0, 8),
          status: payload.status,
          hasPhoto: payload.hasPhoto,
          boostApplied: false,
          publishedAtMs: pubMs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (payload.strategySummary) {
          docPayload.strategySummary = payload.strategySummary;
        }
        const ref = await addDoc(collection(db, 'listings'), docPayload);
        return {
          id: ref.id,
          ownerId: user.uid,
          title: payload.title,
          description: payload.description,
          suggestedPrice: payload.suggestedPrice,
          currency: payload.currency,
          platform: payload.platform,
          platforms: payload.platforms,
          strategySummary: payload.strategySummary,
          status: payload.status,
          hasPhoto: payload.hasPhoto,
          boostApplied: false,
          publishedAtMs: pubMs,
          createdAtMs: Date.now(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'listings');
      }
    }

    const localItem: Listing = {
      id: `local_l_${Date.now()}`,
      ownerId: 'guest',
      title: payload.title,
      description: payload.description,
      suggestedPrice: payload.suggestedPrice,
      currency: payload.currency,
      platform: payload.platform,
      platforms: payload.platforms,
      strategySummary: payload.strategySummary,
      status: payload.status,
      hasPhoto: payload.hasPhoto,
      boostApplied: false,
      publishedAtMs: pubMs,
      createdAtMs: Date.now(),
    };
    setListings((prev) => [localItem, ...prev]);
    return localItem;
  };

  const handleUpdateListing = async (
    listing: Listing,
    patch: Partial<
      Pick<
        Listing,
        | 'title'
        | 'description'
        | 'suggestedPrice'
        | 'platform'
        | 'platforms'
        | 'strategySummary'
        | 'status'
        | 'boostApplied'
        | 'publishedAtMs'
      >
    >,
    logSaleAsGain = false
  ) => {
    if (user) {
      try {
        await updateDoc(doc(db, 'listings', listing.id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
      }
    } else {
      setListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, ...patch } : l))
      );
    }

    if (logSaleAsGain) {
      await handleLogGain({
        amount: listing.suggestedPrice,
        source: 'Vente Express',
        note: `${listing.title} (${listing.platform})`,
        gainCurrency: listing.currency,
      });
    }
  };

  const handleDeleteListing = async (listing: Listing) => {
    if (user) {
      try {
        await deleteDoc(doc(db, 'listings', listing.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `listings/${listing.id}`);
      }
    } else {
      setListings((prev) => prev.filter((l) => l.id !== listing.id));
    }
  };

  const handleDeleteGain = async (gain: GainEntry) => {
    if (user) {
      try {
        await deleteDoc(doc(db, 'gains', gain.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `gains/${gain.id}`);
      }
    } else {
      setGains((prev) => prev.filter((g) => g.id !== gain.id));
    }
  };

  const handleUpdateSettings = async (
    nextCurrency: CurrencyCode,
    nextGoal: number
  ) => {
    if (user) {
      await saveUserProfile(user, nextCurrency, nextGoal, true);
    } else {
      setCurrency(nextCurrency);
      setDailyGoal(nextGoal);
    }
  };

  if (!authReady || (user && !profileLoaded)) {
    return (
      <div className="min-h-screen bg-[#FAFBF9] flex items-center justify-center">
        <div className="text-center space-y-3">
          <img
            src="/icon.svg"
            alt="Gains Jour"
            className="w-12 h-12 rounded-2xl mx-auto"
            referrerPolicy="no-referrer"
          />
          <p className="text-sm font-semibold text-[#064E3B]">
            Chargement de Gains Jour…
          </p>
        </div>
      </div>
    );
  }

  if (!onboardingDone && !guestMode) {
    return (
      <>
        <OnboardingImmediate
          initialCurrency={currency}
          initialGoal={dailyGoal}
          isSignedIn={Boolean(user)}
          onGoogleSignInAndFinish={handleOnboardingGoogleFinish}
          onContinueGuest={handleContinueGuest}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#0F241B] pb-24 md:pb-12">
      {/* Top Bar Contract: 3 zones, single-row, compact height */}
      <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-[#E2E8E4]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-700 rounded-lg"
          >
            <img
              src="/icon.svg"
              alt=""
              className="w-7 h-7 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#064E3B] whitespace-nowrap shrink-0">
              Gains Jour
            </span>
          </button>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-semibold"
          >
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'today'
                  ? 'border-[#064E3B] text-[#064E3B]'
                  : 'border-transparent text-slate-600 hover:text-[#0F241B]'
              }`}
            >
              Aujourd’hui
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vente')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'vente'
                  ? 'border-[#064E3B] text-[#064E3B]'
                  : 'border-transparent text-slate-600 hover:text-[#0F241B]'
              }`}
            >
              Vente Express
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gains')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gains'
                  ? 'border-[#064E3B] text-[#064E3B]'
                  : 'border-transparent text-slate-600 hover:text-[#0F241B]'
              }`}
            >
              Mes Gains
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {user ? (
              <button
                type="button"
                onClick={() => signOutUser()}
                title={`Déconnecter ${user.email || ''}`}
                aria-label="Se déconnecter"
                className="min-h-[40px] px-3 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const cred = await signInWithGoogle();
                  await saveUserProfile(cred.user, currency, dailyGoal, true);
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                Connexion Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuickGainOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043927] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Gain +
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!user && (
          <div className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-amber-950">
              Mode aperçu local actif. Connectez votre compte Google pour sauvegarder votre profil de compétences, vos annonces et vos gains dans Firestore.
            </p>
            <button
              type="button"
              onClick={async () => {
                const cred = await signInWithGoogle();
                await saveUserProfile(cred.user, currency, dailyGoal, true);
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043927] whitespace-nowrap shrink-0"
            >
              Synchroniser avec Google
            </button>
          </div>
        )}

        {activeTab === 'today' && (
          <TodayTab
            currency={currency}
            skills={skills}
            digitalFocus={digitalFocus}
            bioNote={bioNote}
            missions={missions}
            onSaveSkillsProfile={handleSaveSkillsProfile}
            onSaveGeneratedMissions={handleSaveGeneratedMissions}
            onCompleteMission={handleCompleteMission}
            onSkipMission={handleSkipMission}
          />
        )}

        {activeTab === 'vente' && (
          <VenteExpressTab
            currency={currency}
            listings={listings}
            onCreateListing={handleCreateListing}
            onUpdateListing={handleUpdateListing}
            onDeleteListing={handleDeleteListing}
          />
        )}

        {activeTab === 'gains' && (
          <MesGainsTab
            currency={currency}
            dailyGoal={dailyGoal}
            gains={gains}
            onOpenQuickGain={() => setQuickGainOpen(true)}
            onDeleteGain={handleDeleteGain}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </main>

      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8E4] pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'today' ? 'text-[#064E3B]' : 'text-slate-500'
            }`}
          >
            <Sparkles
              className={`w-5 h-5 ${activeTab === 'today' ? 'text-[#064E3B]' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Aujourd’hui
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vente')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'vente' ? 'text-[#064E3B]' : 'text-slate-500'
            }`}
          >
            <Tag
              className={`w-5 h-5 ${activeTab === 'vente' ? 'text-[#064E3B]' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Vente Express
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gains')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'gains' ? 'text-[#064E3B]' : 'text-slate-500'
            }`}
          >
            <TrendingUp
              className={`w-5 h-5 ${activeTab === 'gains' ? 'text-[#064E3B]' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Mes Gains
            </span>
          </button>
        </div>
      </nav>

      <QuickGainModal
        open={quickGainOpen}
        currency={currency}
        onClose={() => setQuickGainOpen(false)}
        onSubmitGain={(payload) => handleLogGain(payload)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GainsJourShell />
    </ErrorBoundary>
  );
}
