const PRIORITY_RANK = {
  'P1 Critical': 4,
  'P2 Urgent': 3,
  'P3 Routine': 2,
  'P4 Self-service': 1
};

const STATUS_RANK = {
  new: 4,
  acknowledged: 3,
  in_progress: 2,
  answered: 1,
  resolved: 0
};

const EMERGENCY_KEYWORDS = [
  'chest pain',
  'can not breathe',
  "can't breathe",
  'difficulty breathing',
  'shortness of breath',
  'stroke',
  'seizure',
  'unconscious',
  'not responding',
  'heavy bleeding',
  'bleeding a lot',
  'fell',
  'fall',
  'hit my head',
  'suicide',
  'kill myself',
  'end my life',
  'heart attack'
];

const URGENT_KEYWORDS = [
  'dizzy',
  'confused',
  'very weak',
  'severe pain',
  'vomit',
  'vomiting',
  'panic attack',
  'anxious',
  'fainted',
  'urgent',
  'need help now'
];

const COMFORT_KEYWORDS = [
  'water',
  'blanket',
  'bathroom',
  'toilet',
  'clean',
  'position',
  'pillow',
  'cold',
  'hot',
  'pain medication',
  'food',
  'drink'
];

const SCHEDULE_KEYWORDS = [
  'schedule',
  'visiting hours',
  'visitor',
  'meal time',
  'breakfast',
  'lunch',
  'dinner',
  'wifi',
  'where is',
  'appointment time',
  'doctor round'
];

const MENTAL_HEALTH_HIGH_RISK = [
  'suicide',
  'kill myself',
  'end my life',
  'want to die',
  'hurt myself',
  'self harm'
];

const MENTAL_HEALTH_MONITOR = [
  'depressed',
  'hopeless',
  'anxious',
  'panic',
  'scared',
  'alone',
  'sad',
  'can not cope',
  "can't cope"
];

const CATEGORY_KEYWORDS = {
  emergency: EMERGENCY_KEYWORDS,
  mental_health: [...MENTAL_HEALTH_HIGH_RISK, ...MENTAL_HEALTH_MONITOR],
  schedule: SCHEDULE_KEYWORDS,
  comfort: COMFORT_KEYWORDS
};

const ALLOWED_PRIORITIES = new Set(Object.keys(PRIORITY_RANK));
const ALLOWED_STATUSES = new Set(Object.keys(STATUS_RANK));

function includesKeyword(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword));
}

function collectKeywords(text, keywords) {
  return keywords.filter((keyword) => text.includes(keyword));
}

function cleanText(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function normalizeMode(mode) {
  return mode === 'emergency' ? 'emergency' : 'general';
}

function hashString(value) {
  return [...value].reduce((total, char) => total + char.charCodeAt(0), 0);
}

function buildVitals(roomNumber, transcript, mode) {
  const seed = hashString(`${roomNumber}:${mode}`) || 17;
  const text = transcript.toLowerCase();

  let heartRate = 68 + (seed % 18);
  let oxygen = 96 + (seed % 3);
  let systolic = 112 + (seed % 14);
  let diastolic = 68 + (seed % 12);
  let temperature = 36.4 + ((seed % 8) * 0.1);
  const flags = [];

  if (mode === 'emergency' || includesKeyword(text, EMERGENCY_KEYWORDS)) {
    heartRate += 22;
    oxygen -= 5;
    systolic += 16;
  } else if (includesKeyword(text, URGENT_KEYWORDS)) {
    heartRate += 10;
    oxygen -= 2;
  }

  if (oxygen <= 92) {
    flags.push('low_oxygen');
  }

  if (heartRate >= 110) {
    flags.push('tachycardia');
  }

  if (systolic >= 140) {
    flags.push('high_blood_pressure');
  }

  return {
    heartRate,
    oxygen,
    bloodPressure: `${systolic}/${diastolic}`,
    temperatureC: Number(temperature.toFixed(1)),
    flags
  };
}

function detectMentalHealthRisk(text) {
  if (includesKeyword(text, MENTAL_HEALTH_HIGH_RISK)) {
    return 'high';
  }

  if (includesKeyword(text, MENTAL_HEALTH_MONITOR)) {
    return 'monitor';
  }

  return 'none';
}

function detectCategory(text, mode) {
  if (mode === 'emergency' || includesKeyword(text, EMERGENCY_KEYWORDS)) {
    return 'emergency';
  }

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (includesKeyword(text, keywords)) {
      return category;
    }
  }

  if (includesKeyword(text, URGENT_KEYWORDS)) {
    return 'symptoms';
  }

  return 'general';
}

function detectPriority({ mode, text, vitals, mentalHealthRisk, category }) {
  if (mode === 'emergency' || category === 'emergency' || mentalHealthRisk === 'high') {
    return 'P1 Critical';
  }

  if (includesKeyword(text, URGENT_KEYWORDS) || vitals.oxygen <= 93 || vitals.heartRate >= 110) {
    return 'P2 Urgent';
  }

  if (category === 'schedule') {
    return 'P4 Self-service';
  }

  return 'P3 Routine';
}

function buildRecommendedAction(priority, category, mentalHealthRisk) {
  if (priority === 'P1 Critical') {
    return 'Notify the assigned nurse immediately and prepare rapid escalation if symptoms continue or worsen.';
  }

  if (mentalHealthRisk === 'high') {
    return 'Escalate to an on-duty clinician right away and keep the patient under observation.';
  }

  if (priority === 'P2 Urgent') {
    return 'A nurse should review this request very soon and confirm the patient is stable.';
  }

  if (category === 'schedule') {
    return 'Provide a direct answer if hospital scheduling data is available, otherwise confirm details with ward staff.';
  }

  return 'Add the request to the nurse workflow and acknowledge the patient so they know help is coming.';
}

function buildPatientMessage({ priority, category, mode, needsNurse, mentalHealthRisk }) {
  if (mode === 'emergency' || priority === 'P1 Critical') {
    return 'Emergency alert sent. Please stay where you are if it is safe. A nurse has been notified immediately.';
  }

  if (mentalHealthRisk === 'high') {
    return 'Your message has been escalated to the care team now. You are not alone, and a clinician should follow up shortly.';
  }

  if (!needsNurse && category === 'schedule') {
    return 'Your request was received. NORA can answer general hospital information, and a staff member can still follow up if needed.';
  }

  return 'Your request has been received and added to the care queue. A staff member will follow up.';
}

function buildSummary(text, category, priority) {
  if (category === 'schedule') {
    return `Patient is asking a general hospital information question. Priority ${priority}.`;
  }

  if (category === 'comfort') {
    return `Patient is requesting bedside assistance or comfort support. Priority ${priority}.`;
  }

  if (category === 'mental_health') {
    return `Patient shared emotional or psychological distress. Priority ${priority}.`;
  }

  if (category === 'emergency') {
    return `Patient described emergency symptoms requiring immediate review. Priority ${priority}.`;
  }

  return `Patient request received: "${text.slice(0, 120)}${text.length > 120 ? '...' : ''}"`;
}

function buildSignals(text, vitals, mentalHealthRisk) {
  return {
    emergencyKeywords: collectKeywords(text, EMERGENCY_KEYWORDS),
    urgentKeywords: collectKeywords(text, URGENT_KEYWORDS),
    mentalHealthKeywords: [
      ...collectKeywords(text, MENTAL_HEALTH_HIGH_RISK),
      ...collectKeywords(text, MENTAL_HEALTH_MONITOR)
    ],
    vitalFlags: vitals.flags,
    mentalHealthRisk
  };
}

function needsNurseReview(category, priority, mentalHealthRisk, mode) {
  if (mode === 'emergency' || priority !== 'P4 Self-service') {
    return true;
  }

  return category !== 'schedule' || mentalHealthRisk !== 'none';
}

function initialStatus(needsNurse) {
  return needsNurse ? 'new' : 'answered';
}

export function createInitialRequest({ id, patientName, roomNumber, preferredLanguage, mode, transcript }) {
  const now = new Date().toISOString();
  const normalizedMode = normalizeMode(mode);
  const cleanedTranscript = cleanText(transcript, 'Patient did not provide details.');
  const cleanedName = cleanText(patientName, 'Anonymous Patient');
  const cleanedRoom = cleanText(roomNumber, 'Unassigned');
  const cleanedLanguage = cleanText(preferredLanguage, 'English');
  const loweredText = cleanedTranscript.toLowerCase();
  const vitals = buildVitals(cleanedRoom, cleanedTranscript, normalizedMode);
  const mentalHealthRisk = detectMentalHealthRisk(loweredText);
  const category = detectCategory(loweredText, normalizedMode);
  const priority = detectPriority({
    mode: normalizedMode,
    text: loweredText,
    vitals,
    mentalHealthRisk,
    category
  });
  const needsNurse = needsNurseReview(category, priority, mentalHealthRisk, normalizedMode);
  const provider = process.env.OPENAI_API_KEY ? 'pending-openai' : 'heuristic';

  const baseRequest = {
    id,
    patientName: cleanedName,
    roomNumber: cleanedRoom,
    preferredLanguage: cleanedLanguage,
    mode: normalizedMode,
    transcript: cleanedTranscript,
    translatedText: cleanedLanguage.toLowerCase() === 'english' ? cleanedTranscript : 'Translation pending enrichment.',
    detectedLanguage: cleanedLanguage,
    category,
    priority,
    priorityRank: PRIORITY_RANK[priority],
    status: initialStatus(needsNurse),
    needsNurse,
    summary: buildSummary(cleanedTranscript, category, priority),
    recommendedAction: buildRecommendedAction(priority, category, mentalHealthRisk),
    patientMessage: buildPatientMessage({
      priority,
      category,
      mode: normalizedMode,
      needsNurse,
      mentalHealthRisk
    }),
    mentalHealthRisk,
    immediateAlert: normalizedMode === 'emergency' || priority === 'P1 Critical',
    aiStatus: process.env.OPENAI_API_KEY ? 'pending' : 'completed',
    aiProvider: provider,
    aiError: null,
    vitals,
    signals: buildSignals(loweredText, vitals, mentalHealthRisk),
    createdAt: now,
    updatedAt: now,
    auditLog: [
      {
        at: now,
        type: 'request_created',
        note: normalizedMode === 'emergency'
          ? 'Emergency button pressed. Alert path triggered before AI enrichment.'
          : 'General request created.'
      }
    ]
  };

  if (baseRequest.immediateAlert) {
    baseRequest.auditLog.push({
      at: now,
      type: 'alert_dispatched',
      note: 'Critical alert dispatched to staff immediately.'
    });
  }

  return baseRequest;
}

function sanitizePriority(priority, fallback) {
  return ALLOWED_PRIORITIES.has(priority) ? priority : fallback;
}

function sanitizeStatus(status, fallback) {
  return ALLOWED_STATUSES.has(status) ? status : fallback;
}

function inferCategoryFromResponse(category, fallback) {
  const cleaned = cleanText(category, fallback);
  return cleaned.toLowerCase().replace(/\s+/g, '_');
}

function tryParseJson(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

function extractOutputText(response) {
  if (typeof response.output_text === 'string' && response.output_text.trim().length > 0) {
    return response.output_text.trim();
  }

  if (!Array.isArray(response.output)) {
    return '';
  }

  const chunks = [];

  for (const item of response.output) {
    if (!Array.isArray(item.content)) {
      continue;
    }

    for (const content of item.content) {
      if (content.type === 'output_text' && typeof content.text === 'string') {
        chunks.push(content.text);
      }
    }
  }

  return chunks.join('\n').trim();
}

async function fetchOpenAIAnalysis(request) {
  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
  const prompt = [
    'You are NORA, a hospital request triage assistant.',
    'Return JSON only. Do not wrap in markdown.',
    'Do not diagnose. Do not prescribe. Preserve emergency urgency.',
    'Required keys:',
    '{',
    '  "detectedLanguage": string,',
    '  "englishTranslation": string,',
    '  "summary": string,',
    '  "category": string,',
    '  "suggestedPriority": "P1 Critical" | "P2 Urgent" | "P3 Routine" | "P4 Self-service",',
    '  "recommendedAction": string,',
    '  "patientMessage": string,',
    '  "mentalHealthRisk": "none" | "monitor" | "high",',
    '  "escalationFlags": string[]',
    '}',
    '',
    `Mode: ${request.mode}`,
    `Preferred language: ${request.preferredLanguage}`,
    `Current priority: ${request.priority}`,
    `Current category: ${request.category}`,
    `Transcript: ${request.transcript}`,
    `Vitals: ${JSON.stringify(request.vitals)}`,
    `Signals: ${JSON.stringify(request.signals)}`
  ].join('\n');

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model,
      input: prompt
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed with status ${response.status}`);
  }

  const payload = await response.json();
  const rawText = extractOutputText(payload);
  const parsed = tryParseJson(rawText);

  if (!parsed) {
    throw new Error('OpenAI response was not valid JSON');
  }

  return parsed;
}

function buildFallbackEnrichment(request, errorMessage = null) {
  const priority = request.priority;
  const category = request.category;
  const mentalHealthRisk = request.mentalHealthRisk;

  return {
    detectedLanguage: request.preferredLanguage,
    translatedText: request.preferredLanguage.toLowerCase() === 'english'
      ? request.transcript
      : `Offline demo mode: original ${request.preferredLanguage} message shown until an AI provider is configured.`,
    summary: buildSummary(request.transcript, category, priority),
    category,
    priority,
    priorityRank: PRIORITY_RANK[priority],
    recommendedAction: buildRecommendedAction(priority, category, mentalHealthRisk),
    patientMessage: buildPatientMessage({
      priority,
      category,
      mode: request.mode,
      needsNurse: request.needsNurse,
      mentalHealthRisk
    }),
    mentalHealthRisk,
    aiProvider: errorMessage ? 'heuristic-fallback' : 'heuristic',
    aiError: errorMessage
  };
}

export async function enrichRequest(currentRequest) {
  if (!process.env.OPENAI_API_KEY) {
    return buildFallbackEnrichment(currentRequest);
  }

  try {
    const analysis = await fetchOpenAIAnalysis(currentRequest);
    const normalizedPriority =
      currentRequest.mode === 'emergency' || currentRequest.priority === 'P1 Critical'
        ? 'P1 Critical'
        : sanitizePriority(analysis.suggestedPriority, currentRequest.priority);
    const normalizedMentalHealthRisk =
      analysis.mentalHealthRisk === 'high' || analysis.mentalHealthRisk === 'monitor'
        ? analysis.mentalHealthRisk
        : currentRequest.mentalHealthRisk;
    const normalizedCategory = inferCategoryFromResponse(analysis.category, currentRequest.category);
    const needsNurse = needsNurseReview(
      normalizedCategory,
      normalizedPriority,
      normalizedMentalHealthRisk,
      currentRequest.mode
    );

    return {
      detectedLanguage: cleanText(analysis.detectedLanguage, currentRequest.preferredLanguage),
      translatedText: cleanText(analysis.englishTranslation, currentRequest.translatedText),
      summary: cleanText(analysis.summary, currentRequest.summary),
      category: normalizedCategory,
      priority: normalizedPriority,
      priorityRank: PRIORITY_RANK[normalizedPriority],
      recommendedAction: cleanText(analysis.recommendedAction, currentRequest.recommendedAction),
      patientMessage: cleanText(analysis.patientMessage, currentRequest.patientMessage),
      mentalHealthRisk: normalizedMentalHealthRisk,
      needsNurse,
      status: needsNurse ? sanitizeStatus(currentRequest.status, 'new') : 'answered',
      signals: {
        ...currentRequest.signals,
        escalationFlags: Array.isArray(analysis.escalationFlags) ? analysis.escalationFlags : []
      },
      aiProvider: 'openai',
      aiError: null
    };
  } catch (error) {
    return buildFallbackEnrichment(currentRequest, error.message);
  }
}

export function sortRequests(requests) {
  return [...requests].sort((left, right) => {
    const statusGap = (STATUS_RANK[right.status] ?? -1) - (STATUS_RANK[left.status] ?? -1);
    if (statusGap !== 0) {
      return statusGap;
    }

    const priorityGap = (right.priorityRank ?? 0) - (left.priorityRank ?? 0);
    if (priorityGap !== 0) {
      return priorityGap;
    }

    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
}
