/* ==========================================================================
   LeanCut STL — Google AI Studio (Gemini) Client & Weekly Analytics Engine
   Zero-dependency browser REST integration (BYOK stored in localStorage only)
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
    let totP = 0, totCal = 0, totFib = 0, totCost = 0;
    let totEnergy = 0, totDigestion = 0, totHunger = 0, totSleep = 0;

    const targetP = Number(profile.targets?.protein || 125);

    for (let offset = -6; offset <= 0; offset++) {
      const date = shiftDateStr(endDateStr, offset);
      const entry = profile.logsByDate?.[date];
      const meals = entry?.meals || [];
      const sums = sumDayMeals(meals);
      const checkIn = entry?.checkIn || null;

      // Consider a day "logged" if it has >1 item OR any non-anchor item OR > 25g protein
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

    // Prioritize latest flash models at the top for fast free-tier usage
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

  /**
   * Builds a compact, high-signal system prompt containing the user's profile,
   * 7-day nutrition history, logged symptoms, InBody trend, and St. Louis store deals.
   */
  function buildSystemInstruction(profile, foods, meals, selectedDate) {
    const summary = computeLocalWeeklySummary(profile, selectedDate);
    const scans = [...(profile.inbodyScans || [])].sort((a, b) => a.date.localeCompare(b.date));
    const latestScan = scans[scans.length - 1];

    const historyLines = summary.dailySeries.map((day) => {
      const mealNames = day.meals
        .map((m) => `${m.name}${m.servings && m.servings !== 1 ? ` (${m.servings}x)` : ''}`)
        .join('; ');
      const ci = day.checkIn;
      const symptomStr = ci
        ? `CheckIn[Energy:${ci.energy || '-'}/5, HungerCtrl:${ci.hunger || '-'}/5, Digestion:${ci.digestion || '-'}/5, Sleep:${ci.sleep || '-'}/5, Workout:${ci.workout || 'none'}, Symptoms:${(ci.symptoms || []).join(',') || 'none'}${ci.notes ? `, Note:"${ci.notes}"` : ''}]`
        : 'CheckIn[none]';
      return `- ${day.date} (${day.dayShort}): ${day.protein}g P, ${day.calories} kcal, ${day.fiber}g F, $${day.cost.toFixed(2)} | Meals: ${mealNames || 'none'} | ${symptomStr}`;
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
      `7-DAY SUMMARY (ending ${selectedDate}): Logged ${summary.loggedDays}/7 days, Hit protein ${summary.proteinHitDays} days. Avg ${summary.avgProtein}g P, ${summary.avgCalories} kcal, ${summary.avgFiber}g F, $${summary.avgCost}/day. Top symptoms: ${summary.topSymptoms.map(([s, c]) => `${s} (${c}x)`).join(', ') || 'none logged'}.`,
      `LAST 7 DAYS DETAIL:\n${historyLines.join('\n')}`,
      `LOCAL ST. LOUIS GROCERY STAPLES (Aldi, Walmart, Target, Schnucks, Costco, Tirupati): ${dealsAndTopFoods}`,
      `QUICK <=15-MIN MEALS LIBRARY: ${quickMealNames}`,
      `RESPONSE STYLE: Be concise, practical, scannable (use clear headings & bullets), cite exact numbers from the user's actual week, strictly honor their diet rules, and proactively ask 2-3 targeted follow-up questions about symptoms/digestion/energy/sleep whenever helpful. Never diagnose medical conditions; remind the user to see a clinician for red-flag or persistent symptoms.`
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  async function callGemini({ apiKey, model, systemInstruction, contents, jsonMode = false }) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) {
      throw new Error('No Google AI Studio API key set. Add your free key in Settings or the banner above.');
    }

    const activeModel = (model || 'gemini-flash-latest').trim().replace(/^models\//, '');
    const body = {
      contents,
      generationConfig: {
        temperature: jsonMode ? 0.2 : 0.65,
        maxOutputTokens: jsonMode ? 600 : 1400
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

    // Auto-heal if the selected model ID is deprecated/404 for this user's API key
    if (!attempt.res.ok && attempt.res.status === 404) {
      try {
        const liveModels = await listAvailableModels(cleanKey);
        const fallbackModel = liveModels.find((m) => m !== activeModel);
        if (fallbackModel) {
          attempt = await doRequest(fallbackModel);
        }
      } catch (_) {
        // Fall through to surface original error
      }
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
      throw new Error('Gemini returned an empty response. Please try rephrasing.');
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
      jsonMode: false
    });
  }

  /**
   * Parses a natural-language meal description into structured macros + estimated US grocery cost.
   */
  async function parseNaturalLanguageMeal({ apiKey, model, description, profile }) {
    const systemInstruction = `You are a precise nutrition calculator. Given a user's meal description, estimate realistic USDA macros and St. Louis US grocery cost. Active profile diet rules: ${profile.dietType} (${profile.dietRules || 'none'}). Return ONLY valid JSON with exact keys: {"name": string, "protein": number, "calories": number, "fiber": number, "cost": number, "notes": string, "dietWarning": string}. Set dietWarning to "" if compliant, or a short warning if it violates their diet rules (e.g., contains liquid milk).`;

    const result = await callGemini({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: `Meal description: ${description}` }] }],
      jsonMode: true
    });

    let parsed;
    try {
      const cleaned = result.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (_) {
      throw new Error('Could not parse structured macros from AI response. Try a simpler description.');
    }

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
    parseNaturalLanguageMeal,
    renderMarkdown,
    shiftDateStr
  };
})();
