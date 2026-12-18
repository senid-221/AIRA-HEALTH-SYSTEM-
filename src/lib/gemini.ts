import { GoogleGenAI } from '@google/genai';

let cachedAi: GoogleGenAI | null = null;
let hydrogenCooldownUntil = 0;

function getAiClient(): GoogleGenAI {
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: process.env['GEMINI_API_KEY'],
      httpOptions: {
        timeout: 15000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedAi;
}

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

interface SdkErrorLike {
  status?: number;
  statusCode?: number;
  message?: string;
  name?: string;
  error?: { message?: string; code?: string };
}

function parseSdkError(err: unknown): { status: number; message: string } {
  const e = (err ?? {}) as SdkErrorLike;
  const rawMessage = e.error?.message || e.message || 'AI service error';
  const inferred429 = /429|rate limit|resource_exhausted|quota/i.test(rawMessage) ? 429 : 0;
  const inferred503 = /503|unavailable|overloaded|timeout|aborted/i.test(rawMessage) ? 503 : 0;
  const status = Number(e.statusCode ?? e.status ?? (inferred429 || inferred503 || 500)) || 500;

  if (status === 429) {
    return {
      status: 429,
      message:
        'Rate limit reached for the AI assistant. Please wait a few seconds and try again.',
    };
  }
  if (status === 503 || e.name === 'AbortError') {
    return {
      status: 503,
      message:
        'The AI health assistant is experiencing temporary high demand. Please try again in a moment.',
    };
  }
  if (status === 400 || status === 403) {
    return {
      status,
      message: 'The AI service rejected the request. Please contact your administrator.',
    };
  }
  return { status, message: rawMessage };
}

function parseJsonSafely<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

interface CreateInteractionInput {
  system_instruction: string;
  input:
    | string
    | Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      >;
  store?: boolean;
  response_format?: {
    type: 'text';
    mime_type: 'application/json';
    schema: Record<string, unknown>;
  };
}

interface InteractionResult {
  output_text?: string;
}

async function createInteractionWithRetry(
  params: CreateInteractionInput,
): Promise<InteractionResult> {
  const ai = getAiClient();
  const skipPrimary = Date.now() < hydrogenCooldownUntil;
  const modelsToTry: Array<{ model: string; thinkingLevel?: 'low' }> = skipPrimary
    ? [{ model: 'gemini-3.5-flash-lite' }]
    : [
        { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
        { model: 'gemini-3.5-flash-lite' },
      ];

  let lastError: unknown;
  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const candidate = modelsToTry[attempt];
    try {
      const payload = {
        ...params,
        model: candidate.model,
        ...(candidate.thinkingLevel
          ? { generation_config: { thinking_level: candidate.thinkingLevel } }
          : {}),
      };
      const result = await ai.interactions.create(
        payload as Parameters<typeof ai.interactions.create>[0],
        { maxRetries: 0, timeout: 15000 },
      );
      return result as InteractionResult;
    } catch (err) {
      lastError = err;
      const { status } = parseSdkError(err);
      if (candidate.model === 'gemini-4-hydrogen' && (status === 429 || status === 503)) {
        hydrogenCooldownUntil = Date.now() + 5 * 60 * 1000;
        continue;
      }
      if ((status === 503 || status === 429) && attempt < modelsToTry.length - 1) {
        continue;
      }
      break;
    }
  }

  const parsed = parseSdkError(lastError);
  throw new GeminiServiceError(parsed.status, parsed.message);
}

export interface SymptomGuidance {
  summary: string;
  severity: 'mild' | 'moderate' | 'urgent';
  possibleFactors: string[];
  selfCareSteps: string[];
  urgentWarningSigns: string[];
  followUpQuestion: string;
}

export interface ReportAnalysis {
  title: string;
  keyFindings: string[];
  normalRangeNotes: string;
  nextSteps: string[];
  summary: string;
}

export async function runSymptomTriage(params: {
  symptomsText: string;
  vitalsContext: string;
}): Promise<SymptomGuidance> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new GeminiServiceError(
      500,
      'The AI health assistant is not configured on this server.',
    );
  }

  const interaction = await createInteractionWithRetry({
    system_instruction:
      'You are Aira, a warm, evidence-based AI health assistant used in Rwanda. Your job is to help a patient understand how serious their symptoms are and decide whether they should visit a hospital or book a doctor appointment. Never give a definitive diagnosis. Provide calm educational triage, practical self-care steps, and clear red-flag warning signs when urgent care is needed. Keep every field concise and easy to scan.',
    input: `User vitals context: ${params.vitalsContext}\n\nDescribed symptoms: ${params.symptomsText}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'Calm 1-2 sentence overview of what the symptoms suggest.',
          },
          severity: {
            type: 'string',
            enum: ['mild', 'moderate', 'urgent'],
            description: 'Estimated triage urgency.',
          },
          possibleFactors: {
            type: 'array',
            items: { type: 'string' },
            description: '2-4 common non-alarmist possibilities to discuss with a clinician.',
          },
          selfCareSteps: {
            type: 'array',
            items: { type: 'string' },
            description: '3-4 safe, practical home comfort steps.',
          },
          urgentWarningSigns: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 signs that require immediate medical evaluation.',
          },
          followUpQuestion: {
            type: 'string',
            description: 'One gentle clarifying question to refine guidance.',
          },
        },
        required: [
          'summary',
          'severity',
          'possibleFactors',
          'selfCareSteps',
          'urgentWarningSigns',
          'followUpQuestion',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new GeminiServiceError(502, 'No response received from AI health assistant.');
  }
  return parseJsonSafely<SymptomGuidance>(raw);
}

export async function analyzeMedicalReport(params: {
  reportText: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<ReportAnalysis> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new GeminiServiceError(
      500,
      'The AI health assistant is not configured on this server.',
    );
  }

  const inputBlocks: Array<
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (params.imageBase64 && params.imageMimeType) {
    inputBlocks.push({
      type: 'image',
      mime_type: params.imageMimeType,
      data: params.imageBase64,
    });
  }

  inputBlocks.push({
    type: 'text',
    text: params.reportText
      ? `Please interpret this medical report or lab note in plain language:\n${params.reportText}`
      : 'Please read and summarize the key markers and findings in this uploaded medical report image in plain language.',
  });

  const interaction = await createInteractionWithRetry({
    system_instruction:
      'You are a patient-friendly medical report interpreter. Translate lab numbers, units, and clinical terms into clear everyday language without making definitive diagnoses. Recommend discussing results with the ordering physician.',
    input: inputBlocks,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short 2-5 word title for the report.' },
          keyFindings: {
            type: 'array',
            items: { type: 'string' },
            description: '3-5 clear bullet points summarizing the markers or notes.',
          },
          normalRangeNotes: {
            type: 'string',
            description: '1-2 sentences explaining how the values compare to typical ranges.',
          },
          nextSteps: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 actionable questions or follow-ups for the next doctor visit.',
          },
          summary: { type: 'string', description: 'Overall 2-sentence plain-language takeaway.' },
        },
        required: ['title', 'keyFindings', 'normalRangeNotes', 'nextSteps', 'summary'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new GeminiServiceError(502, 'Could not analyze medical report.');
  }
  return parseJsonSafely<ReportAnalysis>(raw);
}

export async function runHealthConsult(params: {
  vitalsContext: string;
  history: Array<{ role: string; content: string }>;
  userMessage: string;
}): Promise<string> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new GeminiServiceError(
      500,
      'The AI health assistant is not configured on this server.',
    );
  }

  const transcript = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Patient' : 'Aira'}: ${m.content}`)
    .join('\n');

  const prompt = [
    `Patient current health snapshot: ${params.vitalsContext}`,
    transcript ? `Recent conversation:\n${transcript}` : '',
    `Patient: ${params.userMessage}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const interaction = await createInteractionWithRetry({
    system_instruction:
      'You are Aira, a warm AI health assistant used in Rwanda. Give concise, practical wellness and clinical-education answers in 2-4 sentences or short clear bullets. Always encourage consulting a licensed clinician for urgent or persistent concerns, and suggest booking an appointment when symptoms need in-person review.',
    input: prompt,
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new GeminiServiceError(502, 'Assistant did not return a reply.');
  }
  return reply;
}
