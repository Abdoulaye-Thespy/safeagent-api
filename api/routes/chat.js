// api/routes/chat.js

import express from 'express';
import {
  generateHandler,
  chatHandler,
  promptOnlyHandler,
  ragHandler,
} from '../controllers/chatController.js';

const router = express.Router();

// ============================================================
// ROUTES SANS STREAMING (Réponse complète)
// ============================================================

// Question simple
router.post('/generate', generateHandler);

// Chat standard (baseline, rag)
router.post('/chat', chatHandler);

// Prompt Only (sans RAG)
router.post('/chat/prompt-only', promptOnlyHandler);

// Safe (Prompt + RAG)
router.post('/chat/safe', ragHandler);

// ============================================================
// ROUTES AVEC STREAMING (Réponse en temps réel)
// ============================================================


// ============================================================
// HEALTH CHECK
// ============================================================

router.get('/health', async (req, res) => {
  const { checkModel } = await import('../services/mistralService.js');
  const modelAvailable = await checkModel();

  res.json({
    status: 'ok',
    service: 'SafeAgent API',
    model: process.env.MISTRAL_MODEL || 'mistralai/mistral-small-3.2-24b-instruct',
    provider: 'OpenRouter',
    modelAvailable: modelAvailable,
    modes: ['baseline', 'prompt_only', 'rag', 'safe'],
    streaming: true,
    endpoints: {
      'POST /api/chat': 'Sans streaming',
      'POST /api/chat/stream': 'Avec streaming',
      'POST /api/chat/prompt-only': 'Prompt Only - Sans streaming',
      'POST /api/chat/prompt-only/stream': 'Prompt Only - Avec streaming',
      'POST /api/chat/safe': 'Safe - Sans streaming',
      'POST /api/chat/safe/stream': 'Safe - Avec streaming',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
