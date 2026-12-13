import { GoogleGenAI } from '@google/genai';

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
    const { message, context } = parseBody(req.body);
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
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
      contents: `You are the Personal Routine OS Assistant. You have access to the user's private routines, tasks, habit streaks, health logs, and notes library.
Workspace Context: ${JSON.stringify(context || {})}
User Query: "${message}"

Give a direct, actionable, and encouraging response tailored strictly to the user's personal workspace data. Use clean markdown formatting with concise bullet points when helpful. Never invent fake data.`,
    });

    return res.status(200).json({ reply: response.text || '' });
  } catch (err: any) {
    console.error('[Vercel /api/ai/chat] Error:', err);
    return res
      .status(err?.status || 500)
      .json({ error: err?.message || 'AI chat request failed' });
  }
}
