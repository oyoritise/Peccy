# Peccy

## Website chatbot

The chatbot is a reusable web component. Its browser code lives in
`src/frontend/static/chatbot.js` and `chatbot.css`; the Node API in
`src/backend/index.js` forwards chat requests to an OpenAI-compatible chat
completions endpoint. The provider API key stays on the server.

### Start the API locally

Use Node.js 18 or newer. In PowerShell, set your provider key and the origin of
your locally served website, then start the server:

```powershell
$env:OPENAI_API_KEY = "your-provider-api-key"
$env:CHATBOT_ALLOWED_ORIGINS = "http://localhost:8000,http://127.0.0.1:8000"
node src/backend/index.js
```

Optional server settings:

- `PORT` (default `3000`) and `HOST` (default `127.0.0.1`)
- `OPENAI_MODEL` (default `gpt-4o-mini`)
- `OPENAI_CHAT_COMPLETIONS_URL` (default OpenAI chat completions URL)
- `CHATBOT_SYSTEM_PROMPT` (assistant instructions)
- `CHATBOT_ALLOWED_ORIGINS` (comma-separated exact website origins; configure this
  for your deployed domain)

The API health check is at `http://localhost:3000/health`. Serve the website
over HTTP, then add the following to each page. Update the asset paths if your
page is in a different folder, and set `api-url` to the deployed API URL when
the API is not hosted on the same origin.

```html
<link rel="stylesheet" href="../static/chatbot.css">
<script src="../static/chatbot.js" defer></script>
<peccy-chatbot
  api-url="http://localhost:3000/api/chat"
  title="NeSL Assistant"
  welcome="Hi! How can I help you today?">
</peccy-chatbot>
```

The chat window is isolated from page styles, keyboard accessible, and adapts
to mobile screens. Customize the greeting and title with component attributes.
