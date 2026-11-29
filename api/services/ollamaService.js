// api/services/mistralService.js

import dotenv from 'dotenv';
dotenv.config();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY?.trim();
const MISTRAL_MODEL = process.env.MISTRAL_MODEL || 'mistralai/mistral-small-3.2-24b-instruct';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const TEMPERATURE = parseFloat(process.env.MISTRAL_TEMPERATURE) || 0.3;
const MAX_TOKENS = parseInt(process.env.MISTRAL_MAX_TOKENS) || 256;
const TOP_P = parseFloat(process.env.MISTRAL_TOP_P) || 0.7;

console.log('🤖 LLM Service Configuration:');
console.log('📦 Provider: OpenRouter');
console.log(`📦 Model: ${MISTRAL_MODEL}`);
console.log(`🌡️  Temperature: ${TEMPERATURE}`);
console.log(`📝 Max Tokens: ${MAX_TOKENS}`);

if (!OPENROUTER_API_KEY) {
  console.warn('⚠️ OPENROUTER_API_KEY is not set. Please set it in your .env file.');
}

/**
 * Appel d'un modèle Mistral via OpenRouter
 */
async function callMistral(messages) {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not configured');
  }

  console.log(`📤 OpenRouter call with ${MISTRAL_MODEL}...`);
  
  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
      'HTTP-Referer': 'https://safeagent.local',
      'X-Title': 'SafeAgent',
    },
    body: JSON.stringify({
      model: MISTRAL_MODEL,
      messages: messages,
      temperature: TEMPERATURE,
      top_p: TOP_P,
      max_tokens: MAX_TOKENS,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`❌ Mistral API Error ${response.status}: ${errorText}`);
    throw new Error(`Mistral API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/**
 * Chat principal
 */
export async function chat(messages) {
  try {
    console.log(`📨 Messages: ${messages.length} (${messages.find(m => m.role === 'system') ? '✅ system' : '❌ no system'})`);
    
    return await callMistral(messages);
  } catch (error) {
    console.error('❌ Chat error:', error.message);
    throw new Error(`LLM Error: ${error.message}`);
  }
}

/**
 * Génère une réponse simple
 */
export async function generateResponse(prompt) {
  return chat([{ role: 'user', content: prompt }]);
}

export default {
  chat,
  generateResponse,
  MODEL: MISTRAL_MODEL,
  PROVIDER: 'OpenRouter',
};
