import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json());

// Initialize Google GenAI client (server-side only)
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// 1. AI Planner Route
app.post('/api/ai/planner', async (req: Request, res: Response) => {
  try {
    const { prompt, currentBlocks, profileName } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const aiClient = getAiClient();
    if (!aiClient) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
      });
    }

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
    return res.json(parsed);
  } catch (err: any) {
    console.error('AI Planner Error:', err);
    res.status(err?.status || 500).json({ error: err?.message || 'AI Planner request failed' });
  }
});

// 2. AI Adaptive Reschedule Route
app.post('/api/ai/adaptive-reschedule', async (req: Request, res: Response) => {
  try {
    const { missedBlockTitle, missedTime, currentBlocks } = req.body;
    const aiClient = getAiClient();
    if (!aiClient) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
      });
    }

    const response = await aiClient.models.generateContent({
      model: MODEL_NAME,
      contents: `You are the adaptive routine scheduler in Personal Routine OS.
The user missed block "${missedBlockTitle}" scheduled at ${missedTime}.
Current blocks: ${JSON.stringify(currentBlocks || [])}

Find a feasible free slot or shrink a low-priority block (e.g. entertainment). Return a plain-language explanation and suggested start/end time in HH:MM format.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING },
            suggestedStartTime: { type: Type.STRING },
            suggestedEndTime: { type: Type.STRING },
            affectedBlockTitle: { type: Type.STRING },
            shrinkMinutes: { type: Type.NUMBER },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return res.json(parsed);
  } catch (err: any) {
    console.error('Adaptive Reschedule Error:', err);
    res.status(err?.status || 500).json({ error: err?.message || 'Adaptive reschedule failed' });
  }
});

// 3. AI Assistant & Chat
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { message, context } = req.body;
    if (!message) return res.status(400).json({ error: 'Message required' });

    const aiClient = getAiClient();
    if (!aiClient) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
      });
    }

    const response = await aiClient.models.generateContent({
      model: MODEL_NAME,
      contents: `You are the Personal Routine OS Assistant. You have access to the user's private routines, tasks, habit streaks, health logs, and notes library.
Workspace Context: ${JSON.stringify(context || {})}
User Query: "${message}"

Give a direct, actionable, and encouraging response tailored strictly to the user's personal workspace data. Use clean markdown formatting with concise bullet points when helpful. Never invent fake data.`,
    });

    return res.json({ reply: response.text || '' });
  } catch (err: any) {
    console.error('AI Chat Error:', err);
    res.status(err?.status || 500).json({ error: err?.message || 'AI chat failed' });
  }
});

// 4. AI Daily Briefing & Weekly Review
app.post('/api/ai/briefing', async (req: Request, res: Response) => {
  try {
    const { stats, type } = req.body; // type: 'daily' | 'weekly'
    const aiClient = getAiClient();
    if (!aiClient) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
      });
    }

    const response = await aiClient.models.generateContent({
      model: MODEL_NAME,
      contents: `Generate a concise, motivating ${type === 'weekly' ? 'weekly productivity review' : 'morning daily briefing'} for Personal Routine OS.
User stats: ${JSON.stringify(stats || {})}
Format with:
- Headline statement
- Top 3 focus directives
- Energy & routine pacing tip`,
    });

    return res.json({ briefing: response.text || '' });
  } catch (err: any) {
    console.error('AI Briefing Error:', err);
    res.status(err?.status || 500).json({ error: err?.message || 'AI briefing failed' });
  }
});

// Vite middleware or production static files
async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function updateStyle(id, content) {
  let style = document.querySelector(\`style[data-vite-dev-id="\${id}"]\`);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = document.querySelector(\`style[data-vite-dev-id="\${id}"]\`);
  if (style) style.remove();
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : true,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(path.resolve(__dirname, 'dist'), {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, () => {
    console.log(`[RoutineOS Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
