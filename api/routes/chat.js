// api/routes/chat.js

import express from 'express';
import { getRagStatus } from '../services/ragService.js';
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

router.get('/health', async (_req, res) => {
  try {
    const rag = await getRagStatus();
    res.json({
      status: 'ok',
      service: 'SafeAgent API',
      model: process.env.MISTRAL_MODEL || 'mistralai/mistral-small-3.2-24b-instruct',
      provider: 'OpenRouter',
      rag,
      modes: ['baseline', 'prompt_only', 'rag', 'safe'],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'degraded',
      service: 'SafeAgent API',
      provider: 'OpenRouter',
      rag: { databaseConnected: false },
      error: 'RAG database is unavailable',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
