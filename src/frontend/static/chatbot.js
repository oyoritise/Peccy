'use strict';

const CHATBOT_STYLES = `
  :host {
    --chatbot-surface: #141e18;
    --chatbot-background: #0b0f0d;
    --chatbot-text: #e8ede9;
    --chatbot-muted: #9ca89e;
    color: var(--chatbot-text);
    font: 14px/1.5 Inter, Arial, sans-serif;
  }

  * { box-sizing: border-box; }

  .launcher {
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 9998;
    width: 60px;
    height: 60px;
    border: 0;
    border-radius: 50%;
    background: var(--chatbot-accent);
    color: var(--chatbot-background);
    box-shadow: 0 8px 28px #0008;
    cursor: pointer;
    font: inherit;
    font-size: 25px;
  }

  .launcher:focus-visible, button:focus-visible, textarea:focus-visible {
    outline: 3px solid white;
    outline-offset: 3px;
  }

  .panel {
    position: fixed;
    right: 24px;
    bottom: 98px;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    width: min(370px, calc(100vw - 32px));
    height: min(520px, calc(100dvh - 128px));
    min-height: 320px;
    overflow: hidden;
    border: 1px solid #1e3328;
    border-radius: 16px;
    background: var(--chatbot-background);
    box-shadow: 0 16px 48px #0009;
  }

  .panel[hidden] { display: none; }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 18px;
    background: var(--chatbot-surface);
    border-bottom: 1px solid #1e3328;
  }

  .title { margin: 0; color: var(--chatbot-accent); font-size: 16px; }

  .close {
    padding: 4px 8px;
    border: 0;
    background: transparent;
    color: var(--chatbot-text);
    cursor: pointer;
    font: inherit;
    font-size: 20px;
  }

  .messages {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    padding: 16px;
  }

  .message {
    max-width: 88%;
    padding: 10px 12px;
    border-radius: 12px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .assistant { align-self: flex-start; background: var(--chatbot-surface); }
  .user { align-self: flex-end; background: #0a563b; }
  .status { min-height: 21px; padding: 0 16px; color: var(--chatbot-muted); font-size: 12px; }

  .composer {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 12px;
    border-top: 1px solid #1e3328;
  }

  textarea {
    flex: 1;
    min-width: 0;
    max-height: 100px;
    resize: vertical;
    padding: 10px;
    border: 1px solid #1e3328;
    border-radius: 8px;
    background: var(--chatbot-surface);
    color: var(--chatbot-text);
    font: inherit;
  }

  .send {
    padding: 10px 13px;
    border: 0;
    border-radius: 8px;
    background: var(--chatbot-accent);
    color: var(--chatbot-background);
    cursor: pointer;
    font: inherit;
    font-weight: 600;
  }

  button:disabled { cursor: wait; opacity: 0.6; }

  @media (max-width: 480px) {
    .launcher { right: 16px; bottom: 16px; }
    .panel { right: 16px; bottom: 88px; height: min(520px, calc(100dvh - 112px)); }
  }
`;

class PeccyChatbot extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.history = [];
    this.isSending = false;
  }

  connectedCallback() {
    if (this.shadowRoot.childElementCount > 0) return;

    this.shadowRoot.innerHTML = `
      <style>${CHATBOT_STYLES}</style>
      <button class="launcher" type="button" aria-label="Open chat" aria-expanded="false">✦</button>
      <section class="panel" role="dialog" aria-modal="false" aria-label="Website assistant" hidden>
        <header class="header">
          <h2 class="title"></h2>
          <button class="close" type="button" aria-label="Close chat">×</button>
        </header>
        <div class="messages" role="log" aria-live="polite" aria-relevant="additions"></div>
        <div class="status" role="status" aria-live="polite"></div>
        <form class="composer">
          <textarea name="message" rows="1" maxlength="2000" aria-label="Your message" placeholder="Ask us anything..." required></textarea>
          <button class="send" type="submit">Send</button>
        </form>
      </section>
    `;

    this.panel = this.shadowRoot.querySelector('.panel');
    this.launcher = this.shadowRoot.querySelector('.launcher');
    this.messagesElement = this.shadowRoot.querySelector('.messages');
    this.statusElement = this.shadowRoot.querySelector('.status');
    this.input = this.shadowRoot.querySelector('textarea');
    this.sendButton = this.shadowRoot.querySelector('.send');
    this.shadowRoot.querySelector('.title').textContent = this.getAttribute('title') || 'NeSL Assistant';
    this.addMessage(
      'assistant',
      this.getAttribute('welcome') || 'Hi! How can I help you today?',
    );

    this.launcher.addEventListener('click', () => this.togglePanel());
    this.shadowRoot.querySelector('.close').addEventListener('click', () => this.togglePanel(false));
    this.shadowRoot.querySelector('.composer').addEventListener('submit', (event) => {
      event.preventDefault();
      this.sendMessage();
    });
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        this.shadowRoot.querySelector('.composer').requestSubmit();
      }
    });
  }

  togglePanel(open = this.panel.hidden) {
    this.panel.hidden = !open;
    this.launcher.setAttribute('aria-expanded', String(open));
    this.launcher.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    if (open) this.input.focus();
  }

  addMessage(role, content) {
    const message = document.createElement('div');
    message.className = `message ${role}`;
    message.textContent = content;
    this.messagesElement.append(message);
    this.messagesElement.scrollTop = this.messagesElement.scrollHeight;
  }

  async sendMessage() {
    const content = this.input.value.trim();
    if (!content || this.isSending) return;

    this.history = this.history.slice(-(20 - 1));
    this.history.push({ role: 'user', content });
    this.addMessage('user', content);
    this.input.value = '';
    this.isSending = true;
    this.sendButton.disabled = true;
    this.input.disabled = true;
    this.statusElement.textContent = 'Thinking...';

    try {
      const response = await fetch(this.getAttribute('api-url') || '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: this.history }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Unable to send your message. Please try again.');
      }
      if (typeof result.reply !== 'string' || !result.reply.trim()) {
        throw new Error('The assistant returned an invalid reply. Please try again.');
      }

      this.history.push({ role: 'assistant', content: result.reply });
      this.addMessage('assistant', result.reply);
      this.statusElement.textContent = '';
    } catch (error) {
      this.statusElement.textContent = error instanceof TypeError
        ? 'Could not reach the chatbot server. Check that the API is running, the api-url is correct, and this website origin is allowed.'
        : error.message || 'The assistant is unavailable. Please try again.';
    } finally {
      this.isSending = false;
      this.sendButton.disabled = false;
      this.input.disabled = false;
      this.input.focus();
    }
  }
}

if (!customElements.get('peccy-chatbot')) {
  customElements.define('peccy-chatbot', PeccyChatbot);
}
