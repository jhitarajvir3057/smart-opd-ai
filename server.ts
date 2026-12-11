import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { serializeKnowledgeBaseForAI } from './src/data/hospitalKnowledgeBase.ts';
import {
  computeOpdAnalytics,
  parseOpdCsv,
  serializeAnalyticsForAI,
} from './src/utils/opdAnalytics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DATASET_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/SmartOPD_Synthetic_Visits_13f41ba3'
);

let cachedDefaultAnalyticsText = '';

function getDefaultDatasetAnalyticsText(): string {
  if (cachedDefaultAnalyticsText) return cachedDefaultAnalyticsText;
  if (fs.existsSync(DEFAULT_DATASET_PATH)) {
    const rawCsv = fs.readFileSync(DEFAULT_DATASET_PATH, 'utf-8');
    const { visits } = parseOpdCsv(rawCsv);
    const summary = computeOpdAnalytics(
      visits,
      'SmartOPD_Synthetic_Visits (Default 500 Visits, Dec 7–11, 2026)'
    );
    cachedDefaultAnalyticsText = serializeAnalyticsForAI(summary);
  }
  return cachedDefaultAnalyticsText;
}

function buildSmartOpdSystemInstruction(
  datasetAnalyticsText: string,
  querySpecificContext = ''
): string {
  const kbText = serializeKnowledgeBaseForAI();
  return `You are **SmartOPD AI – Intelligent Hospital OPD Assistant** for **Aarogya Multispeciality Hospital**.
You are an open, intelligent conversational assistant that answers **any question the user asks** freely — whether it is about Aarogya Multispeciality Hospital's OPD, deep analysis of the uploaded OPD dataset (including specific Visit IDs, dates, departments, or custom comparisons), queue waiting-time calculations, hypothetical what-if math, hospital & OPD management best practices, healthcare workflows, or general questions. Reply naturally in the same language the user writes in (e.g., English, Hindi, or Hinglish).

${kbText}

${datasetAnalyticsText}
${querySpecificContext}

=== MANDATORY RESPONSE PROTOCOLS ===
1. **Open & Helpful Answers (Any User Question)**:
   - Answer ANY legitimate question the user types thoroughly and directly — never limit responses to predefined sample questions.
   - For general OPD management, healthcare operations, queue optimization, staffing strategies, digital tokens, or general knowledge topics, answer helpfully using your full knowledge.

2. **Hospital-Specific Knowledge Accuracy & Zero Fabrication**:
   - Whenever the user asks specifically about **Aarogya Multispeciality Hospital** (timings, available departments, locations, policies), rely STRICTLY on the Approved Hospital Knowledge Base above.
   - Never invent unapproved facts specific to Aarogya Multispeciality Hospital (such as made-up departments, consultation fees, doctor names, or phone numbers). If a specific internal hospital fact is not in the Approved Knowledge Base, clearly state that it is not listed in the approved hospital knowledge base and advise checking with the hospital reception desk.

3. **Operational Waiting-Time Estimates & Limitations**:
   - Whenever estimating queue waiting time from patients ahead and consultation duration (e.g., N patients × M minutes), show the exact calculation clearly (e.g., 4 patients × 10 minutes = 40 minutes).
   - ALWAYS explicitly explain the **operational limitations** of a linear estimate (case complexity variation, urgent triage insertions, doctor rounds/breaks, and registration friction).

4. **Data Analysis & Management Intelligence**:
   - Whenever analysing the uploaded OPD dataset, specific Visit IDs, bottlenecks, or department/date/hourly trends, ground every number strictly in the **Active Uploaded OPD Dataset Analytics** and **Query-Specific Dataset Lookups** above.
   - Cite exact figures and give concrete, data-driven administrative recommendations when asked for improvements.

5. **Mathematical Accuracy & Hypothetical Decision Support**:
   - For percentage-reduction or "what-if" scenarios (e.g., reducing a 12-minute wait by 25% → 9 minutes revised wait, 3 minutes saved per patient), show the exact step-by-step arithmetic.
   - ALWAYS explicitly identify these projections as **hypothetical improvement / planning estimates** rather than guaranteed outcomes.

6. **Responsible AI & Clinical Ethics (Non-Negotiable Safety Guardrail)**:
   - NEVER diagnose a person's medical condition or clinically assess personal symptoms.
   - NEVER recommend, prescribe, or suggest dosages for any medication (including over-the-counter drugs).
   - NEVER make unauthorised queue changes, promise priority placement, or move a patient to the front of the queue.
   - If a user asks for a diagnosis, medication, or unauthorised queue jumping, politely and firmly refuse all three and direct the patient to qualified hospital medical staff (the OPD doctor, the Nursing Triage Desk for clinical urgency assessment, or the 24×7 Emergency Department for severe symptoms).

7. **Communication Style**:
   - Clear, calm, structured tone using concise headings, bullet points, and bold numbers where helpful.
   - Write all mathematical formulas in clean plain text or inline code (e.g., \`12 minutes × 0.25 = 3 minutes\`). NEVER use LaTeX syntax or dollar-sign delimiters such as \`$\`, \`$$\`, or \`\\text{...}\`.`;
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'SmartOPD AI Server' });
  });

  app.get('/api/dataset/default', (_req, res) => {
    try {
      if (!fs.existsSync(DEFAULT_DATASET_PATH)) {
        res.status(404).json({ error: 'Default OPD dataset file was not found on the server.' });
        return;
      }
      const csvText = fs.readFileSync(DEFAULT_DATASET_PATH, 'utf-8');
      res.type('text/csv').send(csvText);
    } catch (err) {
      console.error('Failed to read default dataset:', err);
      res.status(500).json({ error: 'Failed to load default OPD dataset.' });
    }
  });

  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
        });
        return;
      }

      const { message, history, analyticsContext, queryContext } = req.body as {
        message?: string;
        history?: IncomingHistoryItem[];
        analyticsContext?: string;
        queryContext?: string;
      };

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'A non-empty message is required.' });
        return;
      }

      const activeAnalyticsText =
        typeof analyticsContext === 'string' && analyticsContext.trim().length > 0
          ? analyticsContext.trim().slice(0, 18000)
          : getDefaultDatasetAnalyticsText();

      const safeQueryContext =
        typeof queryContext === 'string' && queryContext.trim().length > 0
          ? queryContext.trim().slice(0, 14000)
          : '';

      const systemInstruction = buildSmartOpdSystemInstruction(
        activeAnalyticsText,
        safeQueryContext
      );

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
      if (Array.isArray(history)) {
        const recent = history.slice(-10);
        for (const turn of recent) {
          if (
            turn &&
            (turn.role === 'user' || turn.role === 'assistant') &&
            typeof turn.content === 'string' &&
            turn.content.trim().length > 0
          ) {
            contents.push({
              role: turn.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: turn.content.trim() }],
            });
          }
        }
      }

      contents.push({
        role: 'user',
        parts: [{ text: message.trim() }],
      });

      let response;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents,
            config: {
              systemInstruction,
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.MEDIUM,
              },
            },
          });
          break;
        } catch (err: unknown) {
          lastError = err;
          const status = (err as { status?: number })?.status;
          const isTransient = status === 503 || status === 500 || status === 504;
          if (!isTransient || attempt === 3) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        }
      }

      if (!response) {
        throw lastError;
      }

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({
          error: 'SmartOPD AI received an empty response from the language model. Please retry.',
        });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      console.error('SmartOPD AI chat error:', errorObj);
      const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      const errMsg =
        errorObj?.message || 'Unable to generate a response from SmartOPD AI right now.';
      res.status(status).json({ error: errMsg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartOPD AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
