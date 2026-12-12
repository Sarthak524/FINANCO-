import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeCreative,
  formatGeminiError,
  GEMINI_CREATIVE_MODEL,
} from './src/engine/analyzer.ts';
import {
  InputValidationError,
  OutputValidationError,
  validateAnalysisRequest,
} from './src/engine/validator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      stage: 'creative_intelligence_engine',
      model: GEMINI_CREATIVE_MODEL,
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const validatedInput = validateAnalysisRequest(req.body);
      const result = await analyzeCreative(validatedInput);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof InputValidationError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      if (error instanceof OutputValidationError) {
        res.status(502).json({
          error: `Structured output validation failed: ${error.message}`,
        });
        return;
      }

      const formatted = formatGeminiError(error);
      const status =
        formatted.status >= 400 && formatted.status < 600 ? formatted.status : 500;
      res.status(status).json({ error: formatted.message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Creative Intelligence Engine listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
