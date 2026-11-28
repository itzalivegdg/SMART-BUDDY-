import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length && firebaseConfig.projectId) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

type StudyMode = 'tutor' | 'explain' | 'summarize' | 'quiz' | 'exam_prep';

interface StudyHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface TimetableContextItem {
  subject: string;
  courseCode?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

interface TaskContextItem {
  title: string;
  subject: string;
  dueDate: string;
  priority: string;
}

interface StudyRequestBody {
  mode?: StudyMode;
  message?: string;
  subject?: string;
  collegeName?: string;
  history?: StudyHistoryItem[];
  includeScheduleContext?: boolean;
  timetable?: TimetableContextItem[];
  tasks?: TaskContextItem[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      aiConfigured: hasGeminiKey,
    });
  });

  app.post('/api/ai/study', async (req: Request, res: Response) => {
    // Verify Firebase ID token when Authorization header is provided
    const authHeader = req.headers.authorization;
    if (authHeader) {
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Invalid authorization header format.' });
      }
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        try {
          await adminAuth.verifyIdToken(token);
        } catch (err) {
          console.error('Firebase token verification failed:', err);
          return res.status(401).json({ error: 'Invalid or expired authentication session.' });
        }
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        errorCode: 'GEMINI_NOT_CONFIGURED',
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live AI study assistance.',
      });
    }

    const body = (req.body ?? {}) as StudyRequestBody;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 4000) {
      return res.status(400).json({
        error: 'Please enter a study prompt between 1 and 4,000 characters.',
      });
    }

    const mode: StudyMode =
      body.mode && ['tutor', 'explain', 'summarize', 'quiz', 'exam_prep'].includes(body.mode)
        ? body.mode
        : 'tutor';

    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 100) : '';
    const collegeName =
      typeof body.collegeName === 'string' ? body.collegeName.trim().slice(0, 120) : '';

    const scheduleLines: string[] = [];
    if (body.includeScheduleContext) {
      if (Array.isArray(body.timetable) && body.timetable.length > 0) {
        const classesText = body.timetable
          .slice(0, 12)
          .map(
            (c) =>
              `- ${c.subject}${c.courseCode ? ` (${c.courseCode})` : ''}: ${c.dayOfWeek} ${c.startTime}-${c.endTime}`
          )
          .join('\n');
        scheduleLines.push(`Enrolled classes:\n${classesText}`);
      }
      if (Array.isArray(body.tasks) && body.tasks.length > 0) {
        const tasksText = body.tasks
          .slice(0, 10)
          .map((t) => `- [${t.priority}] ${t.title} (${t.subject}, due ${t.dueDate})`)
          .join('\n');
        scheduleLines.push(`Upcoming pending coursework & exams:\n${tasksText}`);
      }
    }

    const modeDirectives: Record<StudyMode, string> = {
      tutor:
        'Act as a clear, encouraging university academic tutor. Give structured explanations with concrete examples and step-by-step reasoning.',
      explain:
        'Break down difficult concepts from first principles, then give an intuitive analogy, key equations or rules, and common exam pitfalls.',
      summarize:
        'Produce a crisp, high-yield study summary using structured headings, bulleted takeaways, and key definitions ready for revision.',
      quiz:
        'Create a rigorous 4-question multiple-choice practice quiz tailored to the topic and level, with 4 plausible options per question and clear explanations for the correct answer.',
      exam_prep:
        'Build an actionable exam preparation guide prioritizing high-yield topics, likely exam question types, memory checks, and a focused study checklist referencing any enrolled coursework context.',
    };

    const systemInstruction = [
      'You are Campus Buddy Study Assistant, an academic tutor for college students.',
      collegeName ? `Institution context: ${collegeName}.` : '',
      subject ? `Primary subject focus: ${subject}.` : '',
      modeDirectives[mode],
      scheduleLines.length > 0
        ? `Student schedule and coursework context:\n${scheduleLines.join('\n\n')}`
        : '',
      'Keep responses accurate, concise, and cleanly formatted in Markdown without filler.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .filter(
            (turn): turn is StudyHistoryItem =>
              Boolean(turn) &&
              (turn.role === 'user' || turn.role === 'assistant') &&
              typeof turn.content === 'string' &&
              turn.content.trim().length > 0
          )
          .map((turn) => ({
            role: turn.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: turn.content.slice(0, 3000) }],
          }))
      : [];

    try {
      if (mode === 'quiz') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            ...safeHistory,
            {
              role: 'user',
              parts: [{ text: rawMessage }],
            },
          ],
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                explanation: {
                  type: Type.STRING,
                  description: 'A brief 1-2 sentence introduction to the practice quiz.',
                },
                quiz: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    questions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          prompt: { type: Type.STRING },
                          options: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                          correctIndex: { type: Type.INTEGER },
                          explanation: { type: Type.STRING },
                        },
                        required: ['id', 'prompt', 'options', 'correctIndex', 'explanation'],
                      },
                    },
                  },
                  required: ['title', 'topic', 'questions'],
                },
              },
              required: ['explanation', 'quiz'],
            },
          },
        });

        const rawJson = (response.text ?? '').trim();
        if (!rawJson) {
          throw new Error('Empty quiz response from Gemini.');
        }

        const parsed = JSON.parse(rawJson) as {
          explanation?: string;
          quiz?: {
            title: string;
            topic: string;
            questions: Array<{
              id: string;
              prompt: string;
              options: string[];
              correctIndex: number;
              explanation: string;
            }>;
          };
        };

        return res.json({
          content: parsed.explanation || 'Here is your interactive practice quiz.',
          quizData: parsed.quiz || null,
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeHistory,
          {
            role: 'user',
            parts: [{ text: rawMessage }],
          },
        ],
        config: {
          systemInstruction,
        },
      });

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }

      return res.json({
        content: text,
        quizData: null,
      });
    } catch (error: unknown) {
      console.error('Gemini API error:', error);
      const errStatus =
        typeof error === 'object' && error !== null && 'status' in error
          ? Number((error as { status?: unknown }).status)
          : undefined;
      const errMessage = error instanceof Error ? error.message : 'Unexpected Gemini API error.';

      if (
        errStatus === 403 ||
        errMessage.includes('API_KEY_INVALID') ||
        errMessage.includes('PERMISSION_DENIED')
      ) {
        return res.status(403).json({
          errorCode: 'GEMINI_KEY_INVALID',
          error:
            'Gemini API key permission was denied or invalid. Check GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      if (errStatus === 429 || errMessage.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          errorCode: 'GEMINI_QUOTA_EXCEEDED',
          error:
            'Gemini API quota limit reached. Try again shortly or verify your billing tier in Settings > Secrets.',
        });
      }
      if (errStatus === 404 || errMessage.includes('NOT_FOUND')) {
        return res.status(502).json({
          errorCode: 'GEMINI_MODEL_NOT_FOUND',
          error: 'Requested Gemini model is currently unavailable for this API key.',
        });
      }
      return res.status(502).json({
        errorCode: 'GEMINI_UPSTREAM_ERROR',
        error: `Unable to generate a study response (${errStatus || 'upstream error'}).`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Buddy server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
