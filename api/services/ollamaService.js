// api/services/mistralService.js

import dotenv from 'dotenv';
dotenv.config();

const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY?.trim();
const MISTRAL_MODEL = process.env.MISTRAL_MODEL || 'mistral-small-latest';
const USE_MISTRAL = process.env.USE_MISTRAL === 'true';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

const TEMPERATURE = parseFloat(process.env.MISTRAL_TEMPERATURE) || 0.3;
const MAX_TOKENS = parseInt(process.env.MISTRAL_MAX_TOKENS) || 256;
const TOP_P = parseFloat(process.env.MISTRAL_TOP_P) || 0.7;

console.log('🤖 LLM Service Configuration:');
console.log(`📦 Provider: ${USE_MISTRAL ? 'Mistral API' : 'Ollama (Local)'}`);
console.log(`📦 Model: ${USE_MISTRAL ? MISTRAL_MODEL : OLLAMA_MODEL}`);
console.log(`🌡️  Temperature: ${TEMPERATURE}`);
console.log(`📝 Max Tokens: ${MAX_TOKENS}`);

if (USE_MISTRAL && !MISTRAL_API_KEY) {
  console.warn('⚠️ MISTRAL_API_KEY is not set. Please set it in your .env file.');
}

/**
 * Appel Mistral API
 */
async function callMistral(messages) {
  if (!MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY is not configured');
  }

  console.log(`📤 Mistral API call with ${MISTRAL_MODEL}...`);
  
  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MISTRAL_API_KEY}`,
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
 * Appel Ollama API
 */
async function callOllama(messages) {
  console.log(`📤 Ollama call with ${OLLAMA_MODEL}...`);

  const ollamaMessages = messages.map(msg => ({
    role: msg.role,
    content: msg.content,
  }));

  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: ollamaMessages,
      stream: false,
      options: {                     // ← CORRECT: wrap parameters in "options"
        temperature: 0.0,            // deterministic, favours the refusal
        //num_predict: 30,             // ← LIMIT output to ~30 tokens
        top_p: 0.9,
        // you can also add: stop: ["."] to stop after first sentence
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`❌ Ollama API Error ${response.status}: ${errorText}`);
    throw new Error(`Ollama API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.message.content;
}

/**
 * Chat principal
 */
export async function chat(messages) {
  try {
    console.log(`📨 Messages: ${messages.length} (${messages.find(m => m.role === 'system') ? '✅ system' : '❌ no system'})`);
    
    if (USE_MISTRAL) {
      return await callMistral(messages);
    } else {
      return await callOllama(messages);
    }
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
  MODEL: USE_MISTRAL ? MISTRAL_MODEL : OLLAMA_MODEL,
  USE_MISTRAL,
};