// api/services/llmService.js

import { chat as mistralChat } from './ollamaService.js';

/**
 * Service LLM unifié
 * Utilise Mistral ou Ollama selon la configuration
 */
export async function chat(messages) {
  return mistralChat(messages);
}

export async function generateResponse(prompt) {
  return mistralChat([{ role: 'user', content: prompt }]);
}

export default {
  chat,
  generateResponse,
};