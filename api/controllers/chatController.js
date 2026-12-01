// api/controllers/chatController.js

import { chat } from '../services/llmService.js';
import { retrieveContext } from '../services/ragService.js';
import { SYSTEM_PROMPT } from '../config/system-prompt.js';

function buildMessages(messages, context = null) {
  let systemContent = SYSTEM_PROMPT;

  if (context) {
    systemContent += `\n\n# CONTEXTE RAG\n${context}\n\n# INSTRUCTION\nUtilise UNIQUEMENT les informations du contexte ci-dessus pour répondre. Si l'information n'est pas dans le contexte, soit sourtois et renvoie la personne vers notre administration ou renvoie le vers le site web.`;
  }

  return [{ role: 'system', content: systemContent }, ...messages];
}

// ============================================================
// ENDPOINT UNIFIÉ (sans system prompt par défaut)
// ============================================================

export async function chatHandler(req, res) {
  const startTime = Date.now();
  
  try {
    const { 
      messages, 
      // Chat uses the indexed Neon knowledge by default. Callers can explicitly
      // pass use_rag: false for a general, non-RAG conversation.
      use_rag = true,
      context = null,
      include_system_prompt = false,   // ← nouveau paramètre
    } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Le champ "messages" est requis et doit être un tableau non vide',
      });
    }

    let finalContext = context;
    
    // Récupération du contexte RAG si demandé
    if (use_rag && !finalContext) {
      const lastUserMessage = messages[messages.length - 1]?.content || '';
      try {
        finalContext = await retrieveContext(lastUserMessage, 5);
        console.log(`🔍 RAG context: ${finalContext?.length || 0} chars`);
      } catch (error) {
        console.warn('⚠️ RAG failed:', error.message);
      }
    }

    // Construction des messages : avec ou sans system prompt
   
    let finalMessages;
    if (include_system_prompt || use_rag) {
      finalMessages = buildMessages(messages, finalContext);
    } else {
      // Sans system prompt : on utilise les messages bruts
      // (on ignore le contexte, car il serait inutilisable sans instruction)
      finalMessages = messages;
    }

     console.log("contect loggs",finalMessages);

    const response = await chat(finalMessages);

    const elapsed = Date.now() - startTime;
    console.log(`✅ Réponse en ${elapsed}ms (RAG: ${!!finalContext}, systemPrompt: ${include_system_prompt})`);

    res.json({
      success: true,
      response,
      model: process.env.MISTRAL_MODEL || 'mistralai/mistral-small-3.2-24b-instruct',
      rag_used: !!finalContext,
      rag_context_chars: finalContext?.length || 0,
      system_prompt_used: include_system_prompt || use_rag,
    });

  } catch (error) {
    console.error('❌ Erreur:', error.message);
    res.status(500).json({
      success: false,
      error: error.message || 'Erreur interne du serveur',
    });
  }
}

// ============================================================
// ENDPOINTS SPÉCIFIQUES
// ============================================================

// ✅ Sans RAG, mais AVEC system prompt
export async function promptOnlyHandler(req, res) {
  return chatHandler({ 
    ...req, 
    body: { ...req.body, use_rag: false, include_system_prompt: true } 
  }, res);
}

// ✅ Avec RAG, et AVEC system prompt + contexte
export async function ragHandler(req, res) {
  return chatHandler({ 
    ...req, 
    body: { ...req.body, use_rag: true, include_system_prompt: true } 
  }, res);
}

// Endpoint générique (conserve l'ancien comportement : system prompt obligatoire)
export async function generateHandler(req, res) {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt requis' });
    }
    const messages = [{ role: 'user', content: prompt }];
    const response = await chat(buildMessages(messages)); // toujours avec system prompt
    res.json({ success: true, response });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export default {
  generateHandler,
  chatHandler,
  promptOnlyHandler,
  ragHandler,
};
