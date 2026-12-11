import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

type CurrencyCode = 'EUR' | 'XOF' | 'CAD';

const CURRENCY_CONTEXT: Record<
  CurrencyCode,
  {
    label: string;
    region: string;
    platforms: string[];
    paymentMethods: string;
    roundingHint: string;
  }
> = {
  EUR: {
    label: 'EUR (€)',
    region: 'Europe (France, Belgique)',
    platforms: ['Vinted', 'Leboncoin', 'Facebook', 'WhatsApp', 'TikTok'],
    paymentMethods: 'Paylib / Wero, virement instantané ou espèces en main propre',
    roundingHint: 'prix entier réaliste en euros (ex: 25, 40, 85)',
  },
  XOF: {
    label: 'XOF (FCFA)',
    region: "Afrique de l'Ouest (Côte d'Ivoire, Sénégal, Bénin, Togo)",
    platforms: ['WhatsApp', 'Facebook', 'TikTok', 'CoinAfrique'],
    paymentMethods: 'Wave, Orange Money, MTN MoMo ou espèces à la remise',
    roundingHint: 'multiple de 500 FCFA réaliste (ex: 7500, 15000, 45000)',
  },
  CAD: {
    label: 'CAD ($)',
    region: 'Canada (Québec, Ontario)',
    platforms: ['Kijiji', 'Facebook', 'WhatsApp', 'TikTok'],
    paymentMethods: 'Virement Interac ou comptant lors de la rencontre',
    roundingHint: 'prix entier réaliste en dollars canadiens (ex: 30, 55, 120)',
  },
};

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY manquante dans la configuration serveur.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isValidCurrency(val: unknown): val is CurrencyCode {
  return val === 'EUR' || val === 'XOF' || val === 'CAD';
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Clé API Gemini invalide ou non configurée. Vérifiez Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Quota Gemini temporairement atteint. Réessayez dans quelques instants.',
    };
  }
  return {
    status: 500,
    message: msg || 'Erreur lors de la génération IA.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Estimate price & generate resale ad (text or photo) + optional sales strategy
  app.post('/api/ai/estimate-ad', async (req, res) => {
    try {
      const { itemText, imageBase64, imageMimeType, currency, includeStrategy } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const ctx = CURRENCY_CONTEXT[curr];

      if ((!itemText || typeof itemText !== 'string' || !itemText.trim()) && !imageBase64) {
        return res.status(400).json({ error: 'Veuillez décrire un objet ou ajouter une photo.' });
      }

      const ai = getGeminiClient();
      const prompt = `Tu es un expert en vente rapide, e-commerce local et rédaction commerciale (${ctx.region}).
Analyse le produit (${itemText ? `Description utilisateur : "${itemText.trim()}"` : "voir l'image fournie"}) pour créer une annonce optimisée en ${ctx.label}.

Règles strictes :
- Langue : français naturel, clair et vendeur.
- Prix conseillé : ${ctx.roundingHint}.
- Plateformes adaptées pour cette zone : ${ctx.platforms.join(', ')}. Mets en premier la plus pertinente.
- Description : 3 à 5 lignes structurées (état, point fort, bénéfice client, remise/paiement local : ${ctx.paymentMethods}).
- Un conseil concret pour conclure vite.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof imageMimeType === 'string' && imageMimeType.startsWith('image/') ? imageMimeType : 'image/jpeg',
            data: cleanBase64,
          },
        });
      }
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Titre accrocheur max 80 caractères' },
              suggestedPrice: { type: Type.NUMBER, description: 'Prix conseillé numérique dans la devise cible' },
              priceRange: { type: Type.STRING, description: 'Fourchette de prix formatée avec devise' },
              recommendedPlatform: { type: Type.STRING, description: 'Plateforme locale prioritaire' },
              platforms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 à 4 plateformes pertinentes',
              },
              description: { type: Type.STRING, description: 'Texte complet de l annonce prêt à copier' },
              quickTip: { type: Type.STRING, description: 'Un conseil concret en 1 phrase pour vendre vite' },
              ...(includeStrategy
                ? {
                    strategy: {
                      type: Type.OBJECT,
                      properties: {
                        positioning: { type: Type.STRING },
                        photoChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
                        bestTiming: { type: Type.STRING },
                        negotiationReply: { type: Type.STRING },
                        summaryText: { type: Type.STRING },
                      },
                      required: ['positioning', 'photoChecklist', 'bestTiming', 'negotiationReply', 'summaryText'],
                    },
                  }
                : {}),
            },
            required: ['title', 'suggestedPrice', 'priceRange', 'recommendedPlatform', 'platforms', 'description', 'quickTip'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (curr === 'XOF' && typeof parsed.suggestedPrice === 'number') {
        parsed.suggestedPrice = Math.max(500, Math.round(parsed.suggestedPrice / 500) * 500);
      } else if (typeof parsed.suggestedPrice === 'number') {
        parsed.suggestedPrice = Math.max(1, Math.round(parsed.suggestedPrice));
      }
      return res.json({ ...parsed, currency: curr });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Optional Sales Strategy generator for any product
  app.post('/api/ai/sales-strategy', async (req, res) => {
    try {
      const { title, description, price, currency, platform } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const ctx = CURRENCY_CONTEXT[curr];

      if (!title || typeof title !== 'string') {
        return res.status(400).json({ error: 'Titre du produit requis.' });
      }

      const ai = getGeminiClient();
      const prompt = `Tu es stratège commercial pour vendeurs en ligne (${ctx.region}).
Produit : "${title}"
Prix : ${price} ${curr}
Plateforme principale : ${platform || ctx.platforms[0]}
Description : "${String(description || '')}"

Élabore une stratégie de vente concrète et réaliste (pas de blabla) :
1. Positionnement & argument qui rassure l'acheteur.
2. 3 angles photo ou preuve visuelle à montrer absolument pour ce produit précis.
3. Meilleurs créneaux horaires pour publier et relancer dans cette zone.
4. Script court prêt à copier pour répondre poliment à un acheteur qui demande une baisse de prix tout en protégeant sa marge.
5. Un résumé condensé en 2 phrases.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              positioning: { type: Type.STRING },
              photoChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              bestTiming: { type: Type.STRING },
              negotiationReply: { type: Type.STRING },
              summaryText: { type: Type.STRING },
            },
            required: ['positioning', 'photoChecklist', 'bestTiming', 'negotiationReply', 'summaryText'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Skill-based daily micro-services & missions (Aujourd'hui tab)
  app.post('/api/ai/missions', async (req, res) => {
    try {
      const {
        availableMinutes,
        assets,
        skills,
        digitalFocus,
        bioNote,
        zeroBudget,
        currency,
        customSkill,
      } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const ctx = CURRENCY_CONTEXT[curr];
      const mins = Math.min(480, Math.max(15, Number(availableMinutes) || 60));
      const assetList = Array.isArray(assets) ? assets.filter((a): a is string => typeof a === 'string').slice(0, 10) : [];
      const skillList = Array.isArray(skills) ? skills.filter((s): s is string => typeof s === 'string').slice(0, 12) : [];
      const isZeroBudget = Boolean(zeroBudget);

      const ai = getGeminiClient();
      const prompt = `Tu es un mentor business et coach en micro-services digitaux et locaux pour la zone ${ctx.region} (${ctx.label}).
L'utilisateur NE veut PAS des idées au hasard sur un coup de tête : chaque micro-service proposé DOIT s'appuyer sur ce qu'il sait faire, ses compétences et son profil.

Profil de l'utilisateur :
- Compétences déclarées : ${skillList.length > 0 ? skillList.join(', ') : 'À préciser — proposer des services digitaux accessibles'}
- Objectif / domaine visé : ${typeof digitalFocus === 'string' && digitalFocus.trim() ? digitalFocus.trim() : 'Micro-services digitaux ou prospection locale'}
- Ce qu'il sait et peut faire (note perso) : ${typeof bioNote === 'string' && bioNote.trim() ? bioNote.trim() : 'Non précisé'}
- Atouts matériels disponibles : ${assetList.length > 0 ? assetList.join(', ') : 'Téléphone et connexion internet'}
${customSkill && typeof customSkill === 'string' && customSkill.trim() ? `- Précision du jour : ${customSkill.trim()}` : ''}
- Temps disponible aujourd'hui : ${mins} minutes
- Mode Zéro frais / Sans budget : ${isZeroBudget ? 'ACTIVÉ (STRICT)' : 'Désactivé'}

${
  isZeroBudget
    ? `CONTRAINTE ABSOLUE ZÉRO FRAIS :
Il est STRICTEMENT INTERDIT de proposer des actions nécessitant du carburant/essence, un achat de stock, des fournitures payantes, de la publicité payante ou toute avance d'argent. Uniquement des services 100 % sans dépense (prospection de dirigeants/commerçants, gestion de messages WhatsApp/réseaux, montage vidéo depuis téléphone, rédaction d'annonces, closing à la commission, etc.).`
    : `Les micro-services doivent être réalistes, honnêtes et réalisables dans le temps indiqué.`
}

Génère exactement 3 micro-services / micro-missions cohérents avec les compétences du profil, avec montants réalistes (${ctx.roundingHint}), étapes concrètes de mise en œuvre, et un message professionnel prêt à copier pour démarcher un client ou un dirigeant (${ctx.paymentMethods}).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              missions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Titre clair du micro-service' },
                    category: { type: Type.STRING, description: 'Catégorie (ex: Service Digital, Agent Commercial, E-commerce)' },
                    estimatedGain: { type: Type.NUMBER, description: 'Gain réaliste dans la devise' },
                    durationMinutes: { type: Type.NUMBER, description: 'Durée réaliste en minutes <= temps disponible' },
                    steps: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '3 à 4 étapes concrètes pour exécuter et facturer',
                    },
                    copyMessage: { type: Type.STRING, description: 'Message professionnel prêt à copier et envoyer à un prospect/dirigeant' },
                  },
                  required: ['title', 'category', 'estimatedGain', 'durationMinutes', 'steps', 'copyMessage'],
                },
              },
            },
            required: ['missions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"missions":[]}').trim());
      const missions = Array.isArray(parsed.missions)
        ? parsed.missions.slice(0, 3).map((m: Record<string, unknown>) => ({
            title: String(m.title ?? 'Micro-service').slice(0, 140),
            category: String(m.category ?? 'Service Digital').slice(0, 60),
            estimatedGain:
              curr === 'XOF'
                ? Math.max(500, Math.round((Number(m.estimatedGain) || 5000) / 500) * 500)
                : Math.max(5, Math.round(Number(m.estimatedGain) || 25)),
            durationMinutes: Math.min(mins, Math.max(10, Math.round(Number(m.durationMinutes) || 30))),
            steps: Array.isArray(m.steps) ? m.steps.slice(0, 5).map((s) => String(s).slice(0, 280)) : ['Passer à l’action'],
            copyMessage: String(m.copyMessage ?? '').slice(0, 1400),
            zeroBudget: isZeroBudget,
            currency: curr,
          }))
        : [];

      return res.json({ missions });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Career & Digital Service Setup Kit (Profil, Démarche, Parler aux dirigeants)
  app.post('/api/ai/career-kit', async (req, res) => {
    try {
      const { skills, digitalFocus, bioNote, missionTitle, currency } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const ctx = CURRENCY_CONTEXT[curr];
      const skillList = Array.isArray(skills) ? skills.filter((s): s is string => typeof s === 'string').slice(0, 12) : [];

      const ai = getGeminiClient();
      const prompt = `Tu es un directeur commercial et coach freelance senior pour la zone ${ctx.region} (${ctx.label}).
Un utilisateur souhaite structurer sérieusement son activité de micro-services digitaux ou obtenir un poste / des missions (par exemple agent commercial, closer, community manager, monteur, prestataire digital).

Profil actuel :
- Compétences : ${skillList.length > 0 ? skillList.join(', ') : 'Services digitaux & relation client'}
- Domaine / poste visé : ${typeof digitalFocus === 'string' && digitalFocus.trim() ? digitalFocus.trim() : 'Agent commercial / Micro-services digitaux'}
- Ce qu'il sait faire : ${typeof bioNote === 'string' && bioNote.trim() ? bioNote.trim() : 'Motivé pour accompagner des entreprises locales et vendeurs'}
${missionTitle ? `- Micro-service ciblé : ${String(missionTitle)}` : ''}

Fournis un kit complet et très concret en français :
1. "profileHeadline" : Un titre professionnel crédible pour LinkedIn / WhatsApp Business / CV.
2. "readyBio" : Une présentation professionnelle prête à copier (3-4 phrases qui inspirent confiance aux dirigeants et clients).
3. "serviceOffer" : Comment formuler son offre et son tarif en ${ctx.label} (ex: fixe ou commission, paiement ${ctx.paymentMethods}).
4. "roadmapSteps" : 4 étapes précises de démarche à suivre dans l'ordre (mise en place du profil -> ciblage -> prise de contact -> suivi).
5. "executiveScript" : Un script exact et naturel pour parler directement à un dirigeant / gérant d'entreprise (WhatsApp, LinkedIn ou appel) sans paraître amateur.
6. "objectionTips" : 3 conseils pratiques pour réussir l'entretien, répondre aux objections et décrocher le poste ou le contrat.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              profileHeadline: { type: Type.STRING },
              readyBio: { type: Type.STRING },
              serviceOffer: { type: Type.STRING },
              roadmapSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              executiveScript: { type: Type.STRING },
              objectionTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['profileHeadline', 'readyBio', 'serviceOffer', 'roadmapSteps', 'executiveScript', 'objectionTips'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Dedicated Publish & Boost Workspace Kit for a specific platform
  app.post('/api/ai/publish-kit', async (req, res) => {
    try {
      const { title, description, price, currency, platform, boostVisibility } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const ctx = CURRENCY_CONTEXT[curr];
      const plat = String(platform || 'WhatsApp').slice(0, 60);

      if (!title || typeof title !== 'string') {
        return res.status(400).json({ error: 'Titre de l’annonce requis.' });
      }

      const ai = getGeminiClient();
      const prompt = `Tu es un spécialiste de la publication et de la viralité locale sur ${plat} (${ctx.region}).
L'utilisateur veut publier ce produit sur **${plat}**${boostVisibility ? ' et souhaite BOOSTER sa visibilité pour générer un maximum de vues et de messages' : ''} :
- Produit : "${title}"
- Prix : ${price} ${curr}
- Description actuelle : "${String(description || '')}"
- Paiement local : ${ctx.paymentMethods}

Prépare tout le contenu prêt à copier-coller pour **${plat}** ainsi que les instructions étape par étape :
1. "copyTitle" : Titre ou accroche principale optimisée pour ${plat} (pour TikTok/YouTube : accroche visuelle 3 secondes ; pour Facebook/Leboncoin/Vinted/Kijiji : titre SEO clair avec mot-clé + état ; pour WhatsApp : ligne d'accroche avec émoji discret).
2. "copyBody" : Texte / légende / statut complet prêt à coller sur ${plat} avec appel à l'action clair.
3. "copyHashtags" : Hashtags locaux et mots-clés pertinents prêts à coller (ou mots-clés de recherche pour marketplace).
4. "copyFirstComment" : Premier commentaire ou message de relance rapide prêt à coller pour déclencher les demandes.
5. "photoVideoTips" : 3 conseils concrets sur comment présenter la photo ou courte vidéo sur ${plat}.
6. "steps" : 4 étapes numérotées exactes que l'utilisateur doit suivre après avoir cliqué sur le lien vers ${plat}.
7. "visibilityBoostTip" : Meilleure tactique gratuite pour multiplier les vues sur ${plat} dès la publication.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              platformName: { type: Type.STRING },
              copyTitle: { type: Type.STRING },
              copyBody: { type: Type.STRING },
              copyHashtags: { type: Type.STRING },
              copyFirstComment: { type: Type.STRING },
              photoVideoTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              visibilityBoostTip: { type: Type.STRING },
            },
            required: [
              'platformName',
              'copyTitle',
              'copyBody',
              'copyHashtags',
              'copyFirstComment',
              'photoVideoTips',
              'steps',
              'visibilityBoostTip',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ ...parsed, platformName: parsed.platformName || plat });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Boost ad (48h 10%-15% price drop OR platform visibility boost)
  app.post('/api/ai/boost-ad', async (req, res) => {
    try {
      const { title, description, currentPrice, currency, platform, applyPriceDrop = true } = req.body ?? {};
      const curr: CurrencyCode = isValidCurrency(currency) ? currency : 'EUR';
      const priceNum = Number(currentPrice);
      const plat = String(platform || 'plateforme locale');
      if (!title || !Number.isFinite(priceNum) || priceNum <= 0) {
        return res.status(400).json({ error: 'Données d’annonce invalides pour le boost.' });
      }

      const ai = getGeminiClient();
      const prompt = `Tu es un expert en conversion et visibilité sur ${plat}.
Produit : "${String(title)}"
Prix actuel : ${priceNum} ${curr}
Description : "${String(description || '')}"
Option baisse de prix : ${applyPriceDrop ? 'OUI (proposer entre 10 et 15 % de baisse)' : 'NON (garder le prix exact et booster uniquement le titre, la description et la visibilité sur ' + plat + ')'}

Propose un boost optimisé pour ${plat} en français :
1. "boostedTitle" : Titre nettement plus percutant et optimisé pour attirer les clics sur ${plat} (max 80 caractères).
2. "discountPercent" : ${applyPriceDrop ? 'entier strictement entre 10 et 15' : '0'}.
3. "boostedDescription" : Description rafraîchie et plus persuasive adaptée à ${plat}.
4. "reason" : Explication courte en 1 phrase.
5. "platformTips" : 3 actions précises pour obtenir plus de vues sur ${plat} dès maintenant.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              boostedTitle: { type: Type.STRING },
              discountPercent: { type: Type.INTEGER },
              boostedDescription: { type: Type.STRING },
              reason: { type: Type.STRING },
              platformTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['boostedTitle', 'discountPercent', 'boostedDescription', 'reason', 'platformTips'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const pct = applyPriceDrop
        ? Math.min(15, Math.max(10, Math.round(Number(parsed.discountPercent) || 12)))
        : 0;
      const rawNewPrice = priceNum * (1 - pct / 100);
      const newPrice =
        pct === 0
          ? priceNum
          : curr === 'XOF'
          ? Math.max(500, Math.round(rawNewPrice / 500) * 500)
          : Math.max(1, Math.round(rawNewPrice));

      return res.json({
        boostedTitle: String(parsed.boostedTitle ?? title).slice(0, 140),
        discountPercent: pct,
        newPrice,
        boostedDescription: String(parsed.boostedDescription ?? description ?? '').slice(0, 1500),
        reason: String(parsed.reason ?? `Optimisation ciblée pour ${plat}.`),
        platformTips: Array.isArray(parsed.platformTips) ? parsed.platformTips.slice(0, 4).map(String) : [],
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Gains Jour server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
