/* ==========================================================================
   LeanCut STL — Google AI Studio (Gemini) Client, Voice Engine & Auto-Lookup
   Zero-dependency browser REST + Web Speech API integration (BYOK localStorage)
   ========================================================================== */

(function () {
  const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
  const DEFAULT_MODELS = [
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.5-pro'
  ];

  function shiftDateStr(baseDateStr, deltaDays) {
    const [y, m, d] = baseDateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function shortDayLabel(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', { weekday: 'short' });
  }

  function sumDayMeals(meals) {
    return (meals || []).reduce(
      (acc, item) => {
        const mult = Number(item.servings ?? 1);
        acc.protein += (Number(item.protein) || 0) * mult;
        acc.calories += (Number(item.calories) || 0) * mult;
        acc.fiber += (Number(item.fiber) || 0) * mult;
        acc.cost += (Number(item.cost) || 0) * mult;
        return acc;
      },
      { protein: 0, calories: 0, fiber: 0, cost: 0 }
    );
  }

  /**
   * Computes rolling 7-day nutrition + symptom stats locally (works offline / without API key).
   */
  function computeLocalWeeklySummary(profile, endDateStr) {
    const dailySeries = [];
    const symptomCounts = {};
    let loggedDays = 0;
    let proteinHitDays = 0;
    let checkinDays = 0;
    let workoutDays = 0;
    let totalExerciseMin = 0;
    let totalBurn = 0;
    let stepsDays = 0;
    let totalSteps = 0;
    let totP = 0, totCal = 0, totFib = 0, totCost = 0;
    let totEnergy = 0, totDigestion = 0, totHunger = 0, totSleep = 0;

    const targetP = Number(profile.targets?.protein || 125);

    for (let offset = -6; offset <= 0; offset++) {
      const date = shiftDateStr(endDateStr, offset);
      const entry = profile.logsByDate?.[date];
      const meals = entry?.meals || [];
      const exercises = entry?.exercises || [];
      const steps = Number(entry?.steps || 0);
      const sums = sumDayMeals(meals);
      const checkIn = entry?.checkIn || null;

      const dayBurn = exercises.reduce((s, ex) => s + (Number(ex.caloriesBurned) || 0), 0);
      const dayExMin = exercises.reduce((s, ex) => s + (Number(ex.minutes) || 0), 0);
      if (exercises.length > 0) {
        workoutDays++;
        totalExerciseMin += dayExMin;
        totalBurn += dayBurn;
      }
      if (steps > 0) {
        stepsDays++;
        totalSteps += steps;
      }

      const hasSubstantialLog =
        meals.length > 1 ||
        meals.some((m) => !m.isAnchor) ||
        sums.protein > 30;

      if (hasSubstantialLog) {
        loggedDays++;
        totP += sums.protein;
        totCal += sums.calories;
        totFib += sums.fiber;
        totCost += sums.cost;
        if (sums.protein >= targetP * 0.95) proteinHitDays++;
      }

      const hasSymptomOrCheckin =
        checkIn &&
        (checkIn.energy ||
          checkIn.digestion ||
          checkIn.hunger ||
          checkIn.sleep ||
          (checkIn.symptoms && checkIn.symptoms.length > 0) ||
          (checkIn.notes && checkIn.notes.trim().length > 0));

      if (hasSymptomOrCheckin) {
        checkinDays++;
        if (checkIn.energy) totEnergy += Number(checkIn.energy);
        if (checkIn.digestion) totDigestion += Number(checkIn.digestion);
        if (checkIn.hunger) totHunger += Number(checkIn.hunger);
        if (checkIn.sleep) totSleep += Number(checkIn.sleep);
        (checkIn.symptoms || []).forEach((s) => {
          symptomCounts[s] = (symptomCounts[s] || 0) + 1;
        });
      }

      dailySeries.push({
        date,
        dayShort: shortDayLabel(date),
        dayNum: Number(date.split('-')[2]),
        protein: Math.round(sums.protein),
        calories: Math.round(sums.calories),
        fiber: Math.round(sums.fiber),
        cost: Number(sums.cost.toFixed(2)),
        hit: sums.protein >= targetP * 0.95,
        hasLog: hasSubstantialLog,
        hasSymptom: Boolean(hasSymptomOrCheckin),
        hasWorkout: exercises.length > 0,
        activeBurn: Math.round(dayBurn),
        exerciseMin: Math.round(dayExMin),
        steps,
        exercises,
        meals,
        checkIn
      });
    }

    const topSymptoms = Object.entries(symptomCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      loggedDays,
      proteinHitDays,
      checkinDays,
      workoutDays,
      totalExerciseMin: Math.round(totalExerciseMin),
      totalBurn: Math.round(totalBurn),
      avgSteps: stepsDays ? Math.round(totalSteps / stepsDays) : 0,
      avgProtein: loggedDays ? Math.round(totP / loggedDays) : 0,
      avgCalories: loggedDays ? Math.round(totCal / loggedDays) : 0,
      avgFiber: loggedDays ? Math.round(totFib / loggedDays) : 0,
      avgCost: loggedDays ? Number((totCost / loggedDays).toFixed(2)) : 0,
      avgEnergy: checkinDays ? Number((totEnergy / checkinDays).toFixed(1)) : null,
      avgDigestion: checkinDays ? Number((totDigestion / checkinDays).toFixed(1)) : null,
      avgHunger: checkinDays ? Number((totHunger / checkinDays).toFixed(1)) : null,
      avgSleep: checkinDays ? Number((totSleep / checkinDays).toFixed(1)) : null,
      topSymptoms,
      dailySeries
    };
  }

  /**
   * Lists live generateContent-compatible Gemini models available for the given Google AI Studio key.
   */
  async function listAvailableModels(apiKey) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) throw new Error('Please enter a Google AI Studio API key first.');

    const res = await fetch(`${GEMINI_API_BASE}/models?key=${encodeURIComponent(cleanKey)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status} — check your API key.`;
      throw new Error(msg);
    }

    const models = (data.models || [])
      .filter((m) => {
        const methods = m.supportedGenerationMethods || [];
        const id = (m.name || '').replace(/^models\//, '');
        return (
          methods.includes('generateContent') &&
          id.startsWith('gemini') &&
          !id.includes('embedding') &&
          !id.includes('tts') &&
          !id.includes('image') &&
          !id.includes('robotics') &&
          !id.includes('computer-use')
        );
      })
      .map((m) => m.name.replace(/^models\//, ''));

    const rank = (id) => {
      if (id === 'gemini-flash-latest') return 0;
      if (id.includes('flash') && !id.includes('lite') && !id.includes('exp') && !id.includes('preview')) return 1;
      if (id.includes('flash-lite') && !id.includes('preview')) return 2;
      if (id.includes('flash')) return 3;
      if (id.includes('pro')) return 4;
      return 5;
    };

    const unique = Array.from(new Set(models)).sort((a, b) => {
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : b.localeCompare(a);
    });

    if (!unique.length) return [...DEFAULT_MODELS];
    return unique;
  }

  function parseJsonResponse(rawText) {
    const cleaned = String(rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch (_) {
      const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
      if (match) return JSON.parse(match[1]);
      throw new Error('Could not parse structured data from AI response. Please try again.');
    }
  }

  function buildSystemInstruction(profile, foods, meals, selectedDate) {
    const summary = computeLocalWeeklySummary(profile, selectedDate);
    const scans = [...(profile.inbodyScans || [])].sort((a, b) => a.date.localeCompare(b.date));
    const latestScan = scans[scans.length - 1];

    const historyLines = summary.dailySeries.map((day) => {
      const mealNames = day.meals
        .map((m) => `${m.name}${m.servings && m.servings !== 1 ? ` (${m.servings}x)` : ''}`)
        .join('; ');
      const exNames = (day.exercises || [])
        .map((ex) => {
          if (ex.type === 'strength' && ex.sets) {
            return `${ex.name} ${ex.sets}x${ex.reps || 10}${ex.weightLb ? `@${ex.weightLb}lb` : ''}`;
          }
          return `${ex.name} ${ex.minutes || 20}m (~${ex.caloriesBurned || 0} kcal)`;
        })
        .join('; ');
      const ci = day.checkIn;
      const symptomStr = ci
        ? `CheckIn[Energy:${ci.energy || '-'}/5, HungerCtrl:${ci.hunger || '-'}/5, Digestion:${ci.digestion || '-'}/5, Sleep:${ci.sleep || '-'}/5, Workout:${ci.workout || 'none'}, Symptoms:${(ci.symptoms || []).join(',') || 'none'}${ci.notes ? `, Note:"${ci.notes}"` : ''}]`
        : 'CheckIn[none]';
      return `- ${day.date} (${day.dayShort}): ${day.protein}g P, ${day.calories} kcal, ${day.fiber}g F, $${day.cost.toFixed(2)} | Burn: ${day.activeBurn} kcal${day.steps ? `, Steps: ${day.steps}` : ''} | Meals: ${mealNames || 'none'} | Exercise: ${exNames || 'none'} | ${symptomStr}`;
    });

    const dealsAndTopFoods = (foods || [])
      .slice()
      .sort((a, b) => {
        const ppdA = (a.proteinPerServing * a.servingsPerPackage) / a.packagePrice;
        const ppdB = (b.proteinPerServing * b.servingsPerPackage) / b.packagePrice;
        return ppdB - ppdA;
      })
      .slice(0, 14)
      .map((f) => {
        const ppd = ((f.proteinPerServing * f.servingsPerPackage) / f.packagePrice).toFixed(1);
        return `${f.name} (${f.store}, $${f.packagePrice.toFixed(2)}, ${ppd}g P/$1, ${f.fiberPerServing}g F/srv${f.weeklyDeal ? ', WEEKLY DEAL' : ''})`;
      })
      .join(' | ');

    const quickMealNames = (meals || [])
      .map((m) => `${m.name} (${m.prepMinutes}m, ${m.protein}g P, ${m.calories} kcal, ${m.fiber}g F, $${m.estCost.toFixed(2)})`)
      .join(' | ');

    return [
      `You are LeanCut STL AI Coach — a sharp, empathetic, evidence-based nutrition, fat-loss, and digestive-wellness coach.`,
      `ACTIVE PROFILE: ${profile.name}`,
      `DIET RULES (STRICT — NEVER VIOLATE): ${profile.dietType}. ${profile.dietRules || 'None specified.'}`,
      `DAILY TARGETS: ${profile.targets.protein}g Protein | ${profile.targets.calories} kcal | ${profile.targets.fiber}g Fiber | Budget $${profile.targets.dailyBudget}/day.`,
      latestScan
        ? `BODY COMPOSITION (Latest InBody ${latestScan.date}): Weight ${latestScan.weight} lb, SMM ${latestScan.smm} lb, Body Fat ${latestScan.bf}%. Goal: <${profile.targets.goalBf}% BF while preserving muscle.`
        : `GOAL: <${profile.targets.goalBf}% Body Fat.`,
      scans.length > 1
        ? `INBODY HISTORY: ${scans.map((s) => `${s.date}: ${s.weight}lb / ${s.smm}lb SMM / ${s.bf}% BF`).join(' -> ')}`
        : '',
      `7-DAY SUMMARY (ending ${selectedDate}): Logged ${summary.loggedDays}/7 days, Hit protein ${summary.proteinHitDays} days, Workouts ${summary.workoutDays} days (${summary.totalExerciseMin} min, ~${summary.totalBurn} kcal burned${summary.avgSteps ? `, avg ${summary.avgSteps} steps` : ''}). Avg ${summary.avgProtein}g P, ${summary.avgCalories} kcal, ${summary.avgFiber}g F, $${summary.avgCost}/day. Top symptoms: ${summary.topSymptoms.map(([s, c]) => `${s} (${c}x)`).join(', ') || 'none logged'}.`,
      `LAST 7 DAYS DETAIL:\n${historyLines.join('\n')}`,
      `LOCAL ST. LOUIS GROCERY STAPLES (Aldi, Walmart, Target, Schnucks, Costco, Tirupati): ${dealsAndTopFoods}`,
      `QUICK <=15-MIN MEALS LIBRARY: ${quickMealNames}`,
      `RESPONSE STYLE: Be concise, practical, scannable (use clear headings & bullets), cite exact numbers from the user's actual week, strictly honor their diet rules, and proactively ask 2-3 targeted follow-up questions about symptoms/digestion/energy/sleep whenever helpful. Never diagnose medical conditions; remind the user to see a clinician for red-flag or persistent symptoms.`
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  async function callGemini({ apiKey, model, systemInstruction, contents, jsonMode = false, maxTokens = 1200 }) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) {
      throw new Error('No Google AI Studio API key set. Add your free key in Settings or the AI Coach tab.');
    }

    const activeModel = (model || 'gemini-flash-latest').trim().replace(/^models\//, '');
    const body = {
      contents,
      generationConfig: {
        temperature: jsonMode ? 0.15 : 0.65,
        maxOutputTokens: maxTokens
      }
    };

    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    if (jsonMode) {
      body.generationConfig.responseMimeType = 'application/json';
    }

    const doRequest = async (modelId) => {
      const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => ({}));
      return { res, data, modelId };
    };

    let attempt = await doRequest(activeModel);

    if (!attempt.res.ok && attempt.res.status === 404) {
      try {
        const liveModels = await listAvailableModels(cleanKey);
        const fallbackModel = liveModels.find((m) => m !== activeModel);
        if (fallbackModel) {
          attempt = await doRequest(fallbackModel);
        }
      } catch (_) {}
    }

    if (!attempt.res.ok) {
      const errMsg = attempt.data?.error?.message || `Gemini API Error (${attempt.res.status})`;
      if (attempt.res.status === 429) {
        throw new Error(`Free-tier rate limit reached (429). Wait ~30 seconds or switch to a Flash-Lite model in Settings. (${errMsg})`);
      }
      throw new Error(errMsg);
    }

    const text =
      attempt.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!text) {
      throw new Error('Gemini returned an empty response. Please try again.');
    }

    return { text, resolvedModel: attempt.modelId };
  }

  /**
   * Sends a multi-turn coach message with full weekly + symptom context.
   */
  async function sendCoachMessage({ apiKey, model, profile, foods, meals, selectedDate, history, userPrompt }) {
    const systemInstruction = buildSystemInstruction(profile, foods, meals, selectedDate);
    const recentHistory = (history || []).slice(-10).map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    }));

    recentHistory.push({
      role: 'user',
      parts: [{ text: userPrompt }]
    });

    return callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: recentHistory,
      jsonMode: false,
      maxTokens: 1400
    });
  }

  /**
   * UNIVERSAL VOICE / TEXT AUTO-LOGGER:
   * Takes anything the user spoke or typed (meals eaten, symptoms/feelings,
   * grocery items to buy, or InBody stats) and returns structured actions so the
   * app logs everything automatically without manual form entry.
   */
  async function parseSmartLogInput({ apiKey, model, utterance, profile, foods, meals, audioBase64, audioMimeType }) {
    const allowedSymptoms = [
      'Feeling Great', 'Bloating', 'Gas', 'Low Energy', 'Afternoon Crash',
      'High Hunger / Cravings', 'Constipation', 'Acid Reflux', 'Poor Sleep',
      'Muscle Soreness', 'Headache'
    ];
    const allowedWorkouts = ['Rest', 'Lifting', 'Cardio', 'Steps 8k+'];
    const knownMealsHint = (meals || []).map((m) => `${m.name} (${m.protein}g P, ${m.calories} kcal, ${m.fiber}g F, $${m.estCost})`).join('; ');
    const latestScan = (profile.inbodyScans || []).slice(-1)[0];
    const userWt = latestScan?.weight || 160;

    const systemInstruction = [
      `You are LeanCut STL's hands-free Voice & AI Auto-Logger. The user either spoke or typed a short update (which may contain voice-to-text typos for Indian or fitness foods like "moon doll" -> Moong Dal, "pan ear" -> Paneer, "way shake" -> Whey Shake, "chia" -> Chia Seeds).`,
      `Active Profile: ${profile.name} (~${userWt} lb). Diet Rules: ${profile.dietType}. ${profile.dietRules || ''}`,
      `Known quick meals for reference: ${knownMealsHint}`,
      `Valid St. Louis store IDs: "aldi", "walmart", "target", "schnucks", "costco", "tirupati".`,
      `Valid symptom tags: ${JSON.stringify(allowedSymptoms)}.`,
      `Valid workout tags: ${JSON.stringify(allowedWorkouts)}.`,
      `Valid navigation tabs: "dashboard", "exercise", "food", "grocery", "coach".`,
      `Extract ALL applicable actions into STRICT JSON with this exact schema:`,
      `{
        "transcript": string,
        "summary": string,
        "dietWarning": string,
        "navigateTab": "dashboard"|"exercise"|"food"|"grocery"|"coach"|null,
        "meals": [
          { "name": string, "protein": number, "calories": number, "fiber": number, "cost": number }
        ],
        "exercises": [
          { "name": string, "type": "strength"|"cardio"|"mobility", "sets": number|null, "reps": number|null, "weightLb": number|null, "minutes": number, "caloriesBurned": number }
        ],
        "steps": number|null,
        "groceries": [
          { "name": string, "store": "aldi"|"walmart"|"target"|"schnucks"|"costco"|"tirupati", "qty": string, "estPrice": number }
        ],
        "checkIn": {
          "energy": number|null,
          "hunger": number|null,
          "digestion": number|null,
          "sleep": number|null,
          "workout": string|null,
          "symptoms": string[],
          "notes": string
        } | null,
        "inbody": {
          "weight": number,
          "smm": number|null,
          "bf": number|null
        } | null
      }`,
      `RULES:`,
      `1. If the user names ANY food/dish/drink they ate (even just "2 boiled eggs" or "banana" or "dosa" or "paneer bhurji"), populate "meals" with accurate realistic USDA/Indian nutrition macros and St. Louis US cost ($).`,
      `2. If the user mentions ANY exercise, lifting, walking, running, cycling, yoga, or workout (e.g. "3 sets of 10 bench press at 45 lb", "walked 30 minutes", "leg day 40 min"), populate "exercises" with realistic minutes and estimated caloriesBurned for a ${userWt} lb person.`,
      `3. If the user mentions a step count (e.g. "9500 steps" or "did 10k steps"), set "steps" to that integer.`,
      `4. Only populate "groceries" if they explicitly ask to buy/add/shop for items. Assign the smartest St. Louis store.`,
      `5. Populate "checkIn" ONLY if they mention symptoms, digestion, bloating, energy, hunger, sleep, or recovery.`,
      `6. Populate "inbody" ONLY if they report body weight / SMM / body fat %.`,
      `7. Populate "navigateTab" ONLY if they explicitly say "open ...", "go to ...", or "show ..." a tab (e.g. "open grocery", "go to exercise", "show meals").`,
      `8. Set "dietWarning" to "" unless an eaten item violates their diet rules (e.g. liquid cow's milk or meat).`,
      `9. Return ONLY valid JSON.`
    ].join('\n');

    const userParts = [];
    if (audioBase64 && audioMimeType) {
      userParts.push({ inlineData: { mimeType: audioMimeType, data: audioBase64 } });
      userParts.push({ text: 'Transcribe this voice recording and extract all nutrition/exercise/steps/grocery/symptom/InBody/navigation actions into the exact JSON schema.' });
    } else {
      userParts.push({ text: `User said/typed: "${utterance}"` });
    }

    const res = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: userParts }],
      jsonMode: true,
      maxTokens: 1100
    });

    const parsed = parseJsonResponse(res.text);
    const validStores = ['aldi', 'walmart', 'target', 'schnucks', 'costco', 'tirupati'];
    const validTabs = ['dashboard', 'exercise', 'food', 'grocery', 'coach'];

    const cleanMeals = Array.isArray(parsed.meals)
      ? parsed.meals
          .filter((m) => m && m.name)
          .map((m) => ({
            name: String(m.name).slice(0, 90),
            protein: Math.max(0, Math.round((Number(m.protein) || 0) * 10) / 10),
            calories: Math.max(0, Math.round(Number(m.calories) || 0)),
            fiber: Math.max(0, Math.round((Number(m.fiber) || 0) * 10) / 10),
            cost: Math.max(0, Math.round((Number(m.cost) || 0) * 100) / 100)
          }))
      : [];

    const cleanExercises = Array.isArray(parsed.exercises)
      ? parsed.exercises
          .filter((ex) => ex && ex.name)
          .map((ex) => ({
            name: String(ex.name).slice(0, 80),
            type: ['strength', 'cardio', 'mobility'].includes(String(ex.type).toLowerCase())
              ? String(ex.type).toLowerCase()
              : 'strength',
            sets: ex.sets ? Math.max(1, Math.round(Number(ex.sets))) : null,
            reps: ex.reps ? Math.max(1, Math.round(Number(ex.reps))) : null,
            weightLb: ex.weightLb ? Math.max(0, Math.round(Number(ex.weightLb) * 10) / 10) : null,
            minutes: Math.max(1, Math.round(Number(ex.minutes) || 15)),
            caloriesBurned: Math.max(0, Math.round(Number(ex.caloriesBurned) || 80))
          }))
      : [];

    const cleanSteps = parsed.steps && Number(parsed.steps) > 0 ? Math.round(Number(parsed.steps)) : null;
    const cleanNav = validTabs.includes(String(parsed.navigateTab).toLowerCase())
      ? String(parsed.navigateTab).toLowerCase()
      : null;

    const cleanGroceries = Array.isArray(parsed.groceries)
      ? parsed.groceries
          .filter((g) => g && g.name)
          .map((g) => ({
            name: String(g.name).slice(0, 90),
            store: validStores.includes(String(g.store).toLowerCase()) ? String(g.store).toLowerCase() : 'aldi',
            qty: String(g.qty || '1').slice(0, 30),
            estPrice: Math.max(0, Math.round((Number(g.estPrice) || 0) * 100) / 100)
          }))
      : [];

    let cleanCheckIn = null;
    if (parsed.checkIn && typeof parsed.checkIn === 'object') {
      const ci = parsed.checkIn;
      const clampRating = (v) => (v !== null && v !== undefined && Number(v) >= 1 && Number(v) <= 5 ? Math.round(Number(v)) : null);
      const syms = Array.isArray(ci.symptoms)
        ? ci.symptoms.filter((s) => allowedSymptoms.includes(s))
        : [];
      const wk = allowedWorkouts.includes(ci.workout) ? ci.workout : null;
      const notes = String(ci.notes || '').trim();
      if (clampRating(ci.energy) || clampRating(ci.hunger) || clampRating(ci.digestion) || clampRating(ci.sleep) || syms.length || wk || notes) {
        cleanCheckIn = {
          energy: clampRating(ci.energy),
          hunger: clampRating(ci.hunger),
          digestion: clampRating(ci.digestion),
          sleep: clampRating(ci.sleep),
          workout: wk,
          symptoms: syms,
          notes
        };
      }
    }

    let cleanInbody = null;
    if (parsed.inbody && Number(parsed.inbody.weight) > 40) {
      cleanInbody = {
        weight: Math.round(Number(parsed.inbody.weight) * 10) / 10,
        smm: parsed.inbody.smm ? Math.round(Number(parsed.inbody.smm) * 10) / 10 : null,
        bf: parsed.inbody.bf ? Math.round(Number(parsed.inbody.bf) * 10) / 10 : null
      };
    }

    return {
      result: {
        transcript: String(parsed.transcript || utterance || '').trim(),
        summary: String(parsed.summary || '').trim(),
        dietWarning: String(parsed.dietWarning || '').trim(),
        navigateTab: cleanNav,
        meals: cleanMeals,
        exercises: cleanExercises,
        steps: cleanSteps,
        groceries: cleanGroceries,
        checkIn: cleanCheckIn,
        inbody: cleanInbody
      },
      resolvedModel: res.resolvedModel
    };
  }

  /**
   * GENERATES A MUSCLE-PRESERVING FAT-LOSS WORKOUT PLAN WITH AI:
   */
  async function generateWorkoutWithAI({ apiKey, model, request, profile }) {
    const latestScan = (profile.inbodyScans || []).slice(-1)[0];
    const wt = latestScan?.weight || 160;
    const systemInstruction = `You are a certified strength & fat-loss coach. Create a concise, practical workout tailored for preserving skeletal muscle mass during a fat-loss cut (user ~${wt} lb, goal <${profile.targets?.goalBf || 20}% BF). Return ONLY valid JSON:
{
  "title": string,
  "totalMinutes": number,
  "estBurn": number,
  "exercises": [
    { "name": string, "type": "strength"|"cardio"|"mobility", "sets": number|null, "reps": number|null, "weightLb": number|null, "minutes": number, "caloriesBurned": number, "cue": string }
  ]
}`;

    const res = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Workout request: ${request}` }] }],
      jsonMode: true,
      maxTokens: 900
    });

    const p = parseJsonResponse(res.text);
    const exercises = Array.isArray(p.exercises)
      ? p.exercises.map((ex) => ({
          name: String(ex.name || 'Exercise').slice(0, 80),
          type: ['strength', 'cardio', 'mobility'].includes(String(ex.type).toLowerCase())
            ? String(ex.type).toLowerCase()
            : 'strength',
          sets: ex.sets ? Math.round(Number(ex.sets)) : null,
          reps: ex.reps ? Math.round(Number(ex.reps)) : null,
          weightLb: ex.weightLb ? Math.round(Number(ex.weightLb) * 10) / 10 : null,
          minutes: Math.max(2, Math.round(Number(ex.minutes) || 6)),
          caloriesBurned: Math.max(10, Math.round(Number(ex.caloriesBurned) || 40)),
          cue: String(ex.cue || '')
        }))
      : [];

    return {
      workout: {
        title: String(p.title || request).slice(0, 80),
        totalMinutes: Math.max(5, Math.round(Number(p.totalMinutes) || exercises.reduce((s, e) => s + e.minutes, 0) || 25)),
        estBurn: Math.max(20, Math.round(Number(p.estBurn) || exercises.reduce((s, e) => s + e.caloriesBurned, 0) || 180)),
        exercises
      },
      resolvedModel: res.resolvedModel
    };
  }

  /**
   * AUTO-LOOKUP ANY GROCERY ITEM FOR THE LEADERBOARD:
   * User gives just an item name (e.g. "Oikos Pro yogurt at Target" or "Aldi peanut butter powder"),
   * and Gemini returns full package price, servings, macros, prep time, and store tag.
   */
  async function lookupGroceryFoodWithAI({ apiKey, model, query, profile }) {
    const systemInstruction = `You are a St. Louis US grocery & nutrition database specialist. Given any grocery product name (and optional store/price hint), return realistic late-2026 St. Louis pricing and exact nutrition label facts as ONLY valid JSON with exact keys:
{
  "name": string,
  "brand": string,
  "store": "aldi"|"walmart"|"target"|"schnucks"|"costco"|"tirupati",
  "category": "Dairy & Whey"|"Eggs"|"Legumes & Dal"|"Tofu & Paneer"|"Fiber Boosters"|"High-Fiber Staples"|"Custom AI",
  "packageSize": string,
  "packagePrice": number,
  "servingsPerPackage": number,
  "servingDesc": string,
  "proteinPerServing": number,
  "caloriesPerServing": number,
  "fiberPerServing": number,
  "prepMinutes": number,
  "weeklyDeal": boolean,
  "dealNote": string,
  "dietWarning": string
}
Active profile diet rules: ${profile.dietType} (${profile.dietRules || 'none'}). Pick the best matching St. Louis store if the user didn't specify one. Keep prepMinutes between 0 and 15.`;

    const res = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Grocery item to look up: ${query}` }] }],
      jsonMode: true,
      maxTokens: 700
    });

    const p = parseJsonResponse(res.text);
    const validStores = ['aldi', 'walmart', 'target', 'schnucks', 'costco', 'tirupati'];
    const store = validStores.includes(String(p.store).toLowerCase()) ? String(p.store).toLowerCase() : 'aldi';

    return {
      food: {
        id: `ai-food-${Date.now().toString(36)}`,
        name: String(p.name || query).slice(0, 85),
        brand: String(p.brand || 'Store Brand').slice(0, 50),
        store,
        category: String(p.category || 'Custom AI'),
        packageSize: String(p.packageSize || '1 package'),
        packagePrice: Math.max(0.25, Math.round((Number(p.packagePrice) || 3.99) * 100) / 100),
        servingsPerPackage: Math.max(1, Math.round((Number(p.servingsPerPackage) || 4) * 10) / 10),
        servingDesc: String(p.servingDesc || '1 serving'),
        proteinPerServing: Math.max(0, Math.round((Number(p.proteinPerServing) || 0) * 10) / 10),
        caloriesPerServing: Math.max(0, Math.round(Number(p.caloriesPerServing) || 0)),
        fiberPerServing: Math.max(0, Math.round((Number(p.fiberPerServing) || 0) * 10) / 10),
        prepMinutes: Math.max(0, Math.min(30, Math.round(Number(p.prepMinutes) || 0))),
        weeklyDeal: Boolean(p.weeklyDeal),
        bestValue: false,
        dealNote: String(p.dealNote || 'AI auto-researched staple'),
        dietWarning: String(p.dietWarning || ''),
        isCustom: true
      },
      resolvedModel: res.resolvedModel
    };
  }

  /**
   * AUTO-BUILD A QUICK MEAL TEMPLATE FROM A DISH NAME:
   */
  async function generateQuickMealWithAI({ apiKey, model, query, profile }) {
    const systemInstruction = `You are a high-protein fat-loss chef in St. Louis. Given a meal idea or dish name, create a <=15-minute recipe that strictly follows the user's diet rules (${profile.dietType}; ${profile.dietRules || 'none'}). Return ONLY valid JSON:
{
  "name": string,
  "category": "Savory Fast"|"No-Cook Bowl"|"Indian-Style"|"Morning Anchor",
  "prepMinutes": number,
  "protein": number,
  "calories": number,
  "fiber": number,
  "estCost": number,
  "stores": ["aldi"|"walmart"|"target"|"schnucks"|"costco"|"tirupati"],
  "description": string,
  "steps": string[],
  "ingredients": [{ "name": string, "store": "aldi"|"walmart"|"target"|"schnucks"|"costco"|"tirupati", "qty": string, "estPrice": number }]
}`;

    const res = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Create quick high-protein meal for: ${query}` }] }],
      jsonMode: true,
      maxTokens: 900
    });

    const p = parseJsonResponse(res.text);
    const validStores = ['aldi', 'walmart', 'target', 'schnucks', 'costco', 'tirupati'];
    const cleanStores = Array.isArray(p.stores)
      ? p.stores.map((s) => String(s).toLowerCase()).filter((s) => validStores.includes(s))
      : ['aldi'];

    return {
      meal: {
        id: `ai-meal-${Date.now().toString(36)}`,
        name: String(p.name || query).slice(0, 85),
        category: String(p.category || 'Savory Fast'),
        prepMinutes: Math.max(1, Math.min(15, Math.round(Number(p.prepMinutes) || 10))),
        protein: Math.max(0, Math.round(Number(p.protein) || 25)),
        calories: Math.max(0, Math.round(Number(p.calories) || 320)),
        fiber: Math.max(0, Math.round(Number(p.fiber) || 5)),
        estCost: Math.max(0.25, Math.round((Number(p.estCost) || 2.0) * 100) / 100),
        stores: cleanStores.length ? cleanStores : ['aldi'],
        tags: ['AI Created'],
        description: String(p.description || ''),
        steps: Array.isArray(p.steps) && p.steps.length ? p.steps.map(String) : ['Prep ingredients and cook until done.'],
        ingredients: Array.isArray(p.ingredients)
          ? p.ingredients.map((i) => ({
              name: String(i.name || ''),
              store: validStores.includes(String(i.store).toLowerCase()) ? String(i.store).toLowerCase() : 'aldi',
              qty: String(i.qty || '1'),
              estPrice: Math.max(0, Math.round((Number(i.estPrice) || 2.0) * 100) / 100)
            }))
          : [],
        isCustom: true
      },
      resolvedModel: res.resolvedModel
    };
  }

  /**
   * AUTO-CLASSIFY FREEFORM GROCERY ITEMS TO THE RIGHT STL STORES + PRICES:
   */
  async function parseGroceryItemsWithAI({ apiKey, model, text, profile }) {
    const systemInstruction = `You are a St. Louis smart grocery assistant. Parse a list of grocery items (typed or spoken) and assign each to the best St. Louis store ("aldi", "walmart", "target", "schnucks", "costco", "tirupati") with realistic quantity and estimated USD price. Tirupati = Indian staples/dal/paneer/spices; Costco = bulk whey/Greek yogurt/chia/egg whites; Aldi = budget eggs/beans/tofu/cottage cheese/keto bread. Diet rules: ${profile.dietType} (${profile.dietRules || ''}). Return ONLY valid JSON: {"items": [{"name": string, "store": string, "qty": string, "estPrice": number}]}`;

    const res = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Grocery items: ${text}` }] }],
      jsonMode: true,
      maxTokens: 600
    });

    const p = parseJsonResponse(res.text);
    const validStores = ['aldi', 'walmart', 'target', 'schnucks', 'costco', 'tirupati'];
    const items = Array.isArray(p.items)
      ? p.items
          .filter((i) => i && i.name)
          .map((i) => ({
            name: String(i.name).slice(0, 85),
            store: validStores.includes(String(i.store).toLowerCase()) ? String(i.store).toLowerCase() : 'aldi',
            qty: String(i.qty || '1'),
            estPrice: Math.max(0, Math.round((Number(i.estPrice) || 0) * 100) / 100)
          }))
      : [];
    return { items, resolvedModel: res.resolvedModel };
  }

  /**
   * Parses a natural-language meal description into structured macros (modal helper).
   */
  async function parseNaturalLanguageMeal({ apiKey, model, description, profile }) {
    const systemInstruction = `You are a precise nutrition calculator. Given a user's meal description, estimate realistic USDA macros and St. Louis US grocery cost. Active profile diet rules: ${profile.dietType} (${profile.dietRules || 'none'}). Return ONLY valid JSON with exact keys: {"name": string, "protein": number, "calories": number, "fiber": number, "cost": number, "notes": string, "dietWarning": string}. Set dietWarning to "" if compliant, or a short warning if it violates their diet rules (e.g., contains liquid milk).`;

    const result = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Meal description: ${description}` }] }],
      jsonMode: true,
      maxTokens: 600
    });

    const parsed = parseJsonResponse(result.text);

    return {
      meal: {
        name: String(parsed.name || description).slice(0, 80),
        protein: Math.max(0, Math.round((Number(parsed.protein) || 0) * 10) / 10),
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        fiber: Math.max(0, Math.round((Number(parsed.fiber) || 0) * 10) / 10),
        cost: Math.max(0, Math.round((Number(parsed.cost) || 0) * 100) / 100),
        notes: String(parsed.notes || ''),
        dietWarning: String(parsed.dietWarning || '')
      },
      resolvedModel: result.resolvedModel
    };
  }

  // ==================== VOICE ENGINE (Web Speech API + MediaRecorder Audio Fallback) ====================
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let activeSession = null;

  function isSpeechSupported() {
    return Boolean(SpeechRec);
  }

  function isAudioRecordSupported() {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  function stopVoice() {
    if (!activeSession) return;
    const s = activeSession;
    activeSession = null;
    try {
      if (s.type === 'speech' && s.rec) s.rec.stop();
      if (s.type === 'audio' && s.recorder && s.recorder.state !== 'inactive') s.recorder.stop();
      if (s.stream) s.stream.getTracks().forEach((t) => t.stop());
    } catch (_) {}
  }

  /**
   * Starts voice capture. Uses live Web Speech API when available (instant streaming text on
   * Pixel Chrome & desktop Chrome), or falls back to MediaRecorder audio capture sent directly
   * to Gemini multimodal when SpeechRecognition isn't supported.
   */
  async function startVoiceCapture({ onInterim, onFinalText, onAudioBlob, onError, onEnd }) {
    if (activeSession) {
      stopVoice();
      return { stopped: true };
    }

    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let finalTranscript = '';
      let hadError = false;

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += t + ' ';
          else interim += t;
        }
        const combined = (finalTranscript + interim).trim();
        if (onInterim) onInterim(combined);
      };

      rec.onerror = (event) => {
        hadError = true;
        activeSession = null;
        const code = event.error || 'unknown';
        let msg = `Voice error (${code})`;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          msg = 'Microphone permission blocked. Allow mic access in your browser bar and try again.';
        } else if (code === 'no-speech') {
          msg = 'No speech heard — tap the mic and speak clearly.';
        } else if (code === 'network') {
          msg = 'Speech recognition needs an internet connection.';
        }
        if (onError) onError(msg);
      };

      rec.onend = () => {
        activeSession = null;
        const clean = finalTranscript.trim();
        if (!hadError && clean && onFinalText) {
          onFinalText(clean);
        }
        if (onEnd) onEnd();
      };

      activeSession = { type: 'speech', rec };
      try {
        rec.start();
        return { started: true, mode: 'speech' };
      } catch (err) {
        activeSession = null;
        if (onError) onError(err.message || 'Could not start microphone.');
        if (onEnd) onEnd();
        return { started: false };
      }
    }

    // Fallback: record short audio clip and send to Gemini directly
    if (isAudioRecordSupported() && onAudioBlob) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        const chunks = [];
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          activeSession = null;
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size > 0) onAudioBlob(blob);
          if (onEnd) onEnd();
        };
        activeSession = { type: 'audio', recorder, stream };
        recorder.start();
        return { started: true, mode: 'audio' };
      } catch (err) {
        if (onError) onError('Microphone access denied or unavailable.');
        if (onEnd) onEnd();
        return { started: false };
      }
    }

    if (onError) onError('Voice input is not supported in this browser. Try Chrome on Android or Desktop.');
    if (onEnd) onEnd();
    return { started: false };
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const str = String(reader.result || '');
        const idx = str.indexOf(',');
        resolve(idx >= 0 ? str.slice(idx + 1) : str);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function speakText(text) {
    if (!('speechSynthesis' in window)) return false;
    window.speechSynthesis.cancel();
    const plain = String(text || '')
      .replace(/[#*`>_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!plain) return false;
    const utter = new SpeechSynthesisUtterance(plain.slice(0, 1200));
    utter.rate = 1.04;
    window.speechSynthesis.speak(utter);
    return true;
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  /**
   * Safe HTML-escaped Markdown renderer for AI Coach chat bubbles.
   */
  function renderMarkdown(raw) {
    const escaped = String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const lines = escaped.split(/\r?\n/);
    const out = [];
    let inList = false;

    const inlineFmt = (s) =>
      s
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        continue;
      }
      if (/^###\s+/.test(trimmed)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<h5>${inlineFmt(trimmed.replace(/^###\s+/, ''))}</h5>`);
      } else if (/^#{1,2}\s+/.test(trimmed)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<h4>${inlineFmt(trimmed.replace(/^#{1,2}\s+/, ''))}</h4>`);
      } else if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        const itemText = trimmed.replace(/^([-*•]|\d+\.)\s+/, '');
        out.push(`<li>${inlineFmt(itemText)}</li>`);
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<p>${inlineFmt(trimmed)}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }

  window.LeanCutAI = {
    DEFAULT_MODELS,
    listAvailableModels,
    computeLocalWeeklySummary,
    sendCoachMessage,
    parseSmartLogInput,
    generateWorkoutWithAI,
    lookupGroceryFoodWithAI,
    generateQuickMealWithAI,
    parseGroceryItemsWithAI,
    parseNaturalLanguageMeal,
    isSpeechSupported,
    isAudioRecordSupported,
    startVoiceCapture,
    stopVoice,
    blobToBase64,
    speakText,
    stopSpeaking,
    renderMarkdown,
    shiftDateStr
  };
})();
