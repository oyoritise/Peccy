'use strict';

const http = require('node:http');
const { URL } = require('node:url');

const MAX_BODY_BYTES = 256 * 1024;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;
const REQUEST_TIMEOUT_MS = 30_000;

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
];

function sendJson(response, statusCode, body, origin) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(origin ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    } : {}),
  });
  response.end(statusCode === 204 ? undefined : JSON.stringify(body));
}

async function readJsonBody(request) {
  let size = 0;
  let tooLarge = false;
  const chunks = [];

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      tooLarge = true;
    } else if (!tooLarge) {
      chunks.push(chunk);
    }
  }

  if (tooLarge) {
    const error = new Error('Request body is too large.');
    error.statusCode = 413;
    throw error;
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    throw Object.assign(new Error(`Send between 1 and ${MAX_MESSAGES} messages.`), { statusCode: 400 });
  }

  const validatedMessages = messages.map((message) => {
    if (
      !message ||
      !['user', 'assistant'].includes(message.role) ||
      typeof message.content !== 'string' ||
      message.content.trim().length === 0 ||
      message.content.length > MAX_MESSAGE_LENGTH
    ) {
      throw Object.assign(new Error('Each message must have a valid role and non-empty text.'), { statusCode: 400 });
    }

    return { role: message.role, content: message.content.trim() };
  });

  if (validatedMessages[validatedMessages.length - 1].role !== 'user') {
    throw Object.assign(new Error('The latest message must be from the user.'), { statusCode: 400 });
  }

  return validatedMessages;
}

function createServer({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const allowedOrigins = new Set(
    (env.CHATBOT_ALLOWED_ORIGINS || DEFAULT_ALLOWED_ORIGINS.join(','))
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  return http.createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      sendJson(response, 403, { error: 'This website is not allowed to use the chatbot.' });
      return;
    }

    const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    if (request.method === 'GET' && requestUrl.pathname === '/health') {
      sendJson(response, 200, { status: 'ok' }, origin);
      return;
    }

    if (request.method === 'OPTIONS' && requestUrl.pathname === '/api/chat') {
      sendJson(response, 204, {}, origin);
      return;
    }

    if (request.method !== 'POST' || requestUrl.pathname !== '/api/chat') {
      sendJson(response, 404, { error: 'Not found.' }, origin);
      return;
    }

    if (!request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
      sendJson(response, 415, { error: 'Content-Type must be application/json.' }, origin);
      return;
    }

    if (!env.OPENAI_API_KEY) {
      sendJson(response, 503, { error: 'The chatbot is not configured yet.' }, origin);
      return;
    }

    if (typeof fetchImpl !== 'function') {
      sendJson(response, 500, { error: 'This server requires Node.js 18 or newer.' }, origin);
      return;
    }

    try {
      const body = await readJsonBody(request);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw Object.assign(new Error('Request body must be a JSON object.'), { statusCode: 400 });
      }
      const messages = validateMessages(body.messages);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let upstreamResponse;
      let result;

      try {
        upstreamResponse = await fetchImpl(
          env.OPENAI_CHAT_COMPLETIONS_URL || 'https://api.openai.com/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.OPENAI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: env.OPENAI_MODEL || 'gpt-4o-mini',
              messages: [
                {
                  role: 'system',
                  content: env.CHATBOT_SYSTEM_PROMPT ||
                    'You are the NeSL website assistant. Be helpful, concise, and honest. If you do not know a current match, product, or account detail, say so and direct the visitor to the website team.',
                },
                ...messages,
              ],
            }),
            signal: controller.signal,
          },
        );
        try {
          result = await upstreamResponse.json();
        } catch (error) {
          if (error.name === 'AbortError') throw error;
          result = null;
        }
      } finally {
        clearTimeout(timeout);
      }

      if (!upstreamResponse.ok) {
        console.error(`AI provider returned HTTP ${upstreamResponse.status}.`);
        sendJson(response, 502, { error: 'The assistant could not reply right now. Please try again.' }, origin);
        return;
      }

      const answer = result?.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || answer.trim().length === 0) {
        console.error('AI provider returned an empty or invalid response.');
        sendJson(response, 502, { error: 'The assistant returned an invalid reply. Please try again.' }, origin);
        return;
      }

      sendJson(response, 200, { reply: answer.trim() }, origin);
    } catch (error) {
      if (response.headersSent) {
        return;
      }
      if (error.name === 'AbortError') {
        sendJson(response, 504, { error: 'The assistant took too long to reply. Please try again.' }, origin);
        return;
      }
      if (error.statusCode) {
        sendJson(response, error.statusCode, { error: error.message }, origin);
        return;
      }

      console.error('Chat request failed:', error.message);
      sendJson(response, 502, { error: 'The assistant is temporarily unavailable. Please try again.' }, origin);
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`Chatbot API listening on http://${host}:${port}`);
  });
}

module.exports = { createServer };
