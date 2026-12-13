import { GoogleGenAI, Type } from '@google/genai';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

const MODEL_NAME = 'gemini-4-hydrogen';

function parseBody(body: unknown): Record<string, any> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body as Record<string, any>;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { prompt, currentBlocks, profileName } = parseBody(req.body);
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Project Settings → Environment Variables and redeploy.',
      });
    }

    const aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await aiClient.models.generateContent({
      model: MODEL_NAME,
      contents: `You are the AI Planner inside Personal Routine OS.
User prompt: "${prompt}"
Current Profile: "${profileName || 'My Daily Routine'}"
Existing schedule reference: ${JSON.stringify(currentBlocks || [])}

Analyze the user's constraints and return a structured JSON plan with realistic non-overlapping blocks, any conflicts detected, and concise reasoning. Do not overwrite schedule without confirmation; this is a proposed preview plan.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  type: { type: Type.STRING },
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  priority: { type: Type.STRING },
                  isFlexible: { type: Type.BOOLEAN },
                },
              },
            },
            conflictsDetected: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            reasoning: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return res.status(200).json(parsed);
  } catch (err: any) {
    console.error('[Vercel /api/ai/planner] Error:', err);
    return res
      .status(err?.status || 500)
      .json({ error: err?.message || 'AI planner request failed' });
  }
}
