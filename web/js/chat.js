/* ============================================================
   chat.js — chat tab logic
   - sidebar with persistent chat history (localStorage)
   - streaming + non-streaming completions
   - basic markdown rendering (safe-ish)
   - regenerate, edit, copy, delete actions
   ============================================================ */

const Chat = (() => {
  let chats = {};           // id -> { id, title, messages: [{role, content, provider}], createdAt }
  let currentChatId = null;
  let abortController = null;
  let isStreaming = false;

  /* ---------- Storage ---------- */
  function loadChats() {
    if (Settings.load().saveHistory === false) { chats = {}; return; }
    try {
      chats = JSON.parse(localStorage.getItem('g4f.chats') || '{}');
    } catch { chats = {}; }
  }
  function saveChats() {
    if (Settings.load().saveHistory === false) return;
    try {
      localStorage.setItem('g4f.chats', JSON.stringify(chats));
    } catch (e) {
      console.warn('Could not save chats:', e);
    }
  }
  function newChat() {
    const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    chats[id] = { id, title: 'New chat', messages: [], createdAt: Date.now() };
    currentChatId = id;
    saveChats();
    renderSidebar();
    renderMessages();
    document.getElementById('composer-input').focus();
  }
  function deleteChat(id) {
    delete chats[id];
    if (currentChatId === id) {
      const ids = Object.keys(chats);
      currentChatId = ids.length ? ids[0] : null;
      if (!currentChatId) newChat();
    }
    saveChats();
    renderSidebar();
    renderMessages();
  }
  function selectChat(id) {
    currentChatId = id;
    renderSidebar();
    renderMessages();
  }

  /* ---------- Sidebar render ---------- */
  function renderSidebar(filter = '') {
    const list = document.getElementById('chat-list');
    const ids = Object.keys(chats).sort((a,b) => chats[b].createdAt - chats[a].createdAt);
    const filtered = filter
      ? ids.filter(id => (chats[id].title || '').toLowerCase().includes(filter.toLowerCase()))
      : ids;
    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">' +
        (filter ? 'No chats match your search.' : 'No chats yet. Click <strong>New chat</strong> to start.') +
        '</div>';
      return;
    }
    list.innerHTML = filtered.map(id => {
      const c = chats[id];
      return `<div class="chat-item ${id === currentChatId ? 'active' : ''}" data-chat-id="${id}">
        <span class="chat-item-title">${escapeHtml(c.title || 'New chat')}</span>
        <button class="chat-item-delete" data-delete-id="${id}" title="Delete chat">✕</button>
      </div>`;
    }).join('');
    list.querySelectorAll('.chat-item').forEach(el => {
      el.addEventListener('click', () => selectChat(el.dataset.chatId));
    });
    list.querySelectorAll('[data-delete-id]').forEach(b => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Delete this chat?')) deleteChat(b.dataset.deleteId);
      });
    });
  }

  /* ---------- Messages render ---------- */
  function currentChat() {
    if (!currentChatId || !chats[currentChatId]) {
      // Auto-create if missing
      if (Object.keys(chats).length === 0) newChat();
      else currentChatId = Object.keys(chats)[0];
    }
    return chats[currentChatId];
  }

  function renderMessages() {
    const c = currentChat();
    const empty = document.getElementById('chat-empty');
    const msgsEl = document.getElementById('messages');
    const regen = document.getElementById('regenerate-btn');

    if (!c || c.messages.length === 0) {
      empty.style.display = '';
      msgsEl.innerHTML = '';
      regen.disabled = true;
      return;
    }
    empty.style.display = 'none';
    msgsEl.innerHTML = c.messages.map((m, i) => renderMessage(m, i)).join('');
    msgsEl.querySelectorAll('[data-copy-msg]').forEach(b => {
      b.addEventListener('click', () => {
        navigator.clipboard.writeText(c.messages[+b.dataset.copyMsg].content || '');
        Toast.show('Copied to clipboard', 'success', 1500);
      });
    });
    msgsEl.querySelectorAll('[data-regen]').forEach(b => {
      b.addEventListener('click', () => regenerate());
    });
    // Scroll to bottom
    const scroll = document.getElementById('chat-scroll');
    scroll.scrollTop = scroll.scrollHeight;
    regen.disabled = c.messages.length === 0 || c.messages[c.messages.length-1].role !== 'assistant';
  }

  function renderMessage(m, i) {
    const isUser = m.role === 'user';
    const isError = m.role === 'error';
    const avatar = isUser ? 'U' : (isError ? '!' : 'g');
    const role = isUser ? 'user' : (isError ? 'error' : 'assistant');
    const providerTag = m.provider ? `<span class="provider-tag">${escapeHtml(m.provider)}</span>` : '';
    const content = isError ? m.content : renderMarkdown(m.content || '');
    const copyBtn = !isError
      ? `<button class="msg-action-btn" data-copy-msg="${i}" title="Copy message">Copy</button>`
      : '';
    const regenBtn = (!isUser && !isError)
      ? `<button class="msg-action-btn" data-regen title="Regenerate">Regenerate</button>`
      : '';
    return `<div class="message ${role}" data-msg-idx="${i}">
      <div class="message-avatar">${avatar}</div>
      <div class="message-body">
        <div class="message-meta">
          <strong>${isUser ? 'You' : (isError ? 'Error' : 'Assistant')}</strong>
          ${providerTag}
        </div>
        <div class="message-content">${content}</div>
        <div class="message-actions">${copyBtn}${regenBtn}</div>
      </div>
    </div>`;
  }

  /* ---------- Tiny safe-ish markdown renderer ----------
     Supports: code fences, inline code, bold, italic, links,
     lists (ul/ol), tables, headings, blockquotes, hr, paragraphs.
     Escapes HTML first to prevent XSS from model output. */
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function renderMarkdown(text) {
    // Split out code blocks first
    const parts = [];
    let lastIdx = 0;
    const re = /```(\w*)\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      parts.push({ type: 'text',  value: text.slice(lastIdx, m.index) });
      parts.push({ type: 'code',  lang: m[1], value: m[2] });
      lastIdx = m.index + m[0].length;
    }
    parts.push({ type: 'text', value: text.slice(lastIdx) });

    return parts.map(p => {
      if (p.type === 'code') {
        return `<pre><code>${escapeHtml(p.value)}</code></pre>`;
      }
      return renderInlineMarkdown(p.value);
    }).join('');
  }
  function renderInlineMarkdown(text) {
    // Escape HTML
    let s = escapeHtml(text);
    // Tables (basic — GFM)
    s = renderTable(s);
    // Headings
    s = s.replace(/^###### (.+)$/gm, '<h6>$1</h6>')
         .replace(/^##### (.+)$/gm, '<h5>$1</h5>')
         .replace(/^#### (.+)$/gm, '<h4>$1</h4>')
         .replace(/^### (.+)$/gm, '<h3>$1</h3>')
         .replace(/^## (.+)$/gm, '<h2>$1</h2>')
         .replace(/^# (.+)$/gm, '<h1>$1</h1>');
    // Horizontal rule
    s = s.replace(/^---+$/gm, '<hr>');
    // Blockquote
    s = s.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
    // Bold + italic
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
         .replace(/\*([^*]+)\*/g, '<em>$1</em>')
         .replace(/__([^_]+)__/g, '<strong>$1</strong>')
         .replace(/_([^_]+)_/g, '<em>$1</em>');
    // Inline code
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Links [text](url) — only https
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    // Unordered lists
    s = s.replace(/^[\*\-] (.+)$/gm, '<li>$1</li>');
    s = s.replace(/(<li>[\s\S]+?<\/li>)(?!\s*<li>)/g, '<ul>$1</ul>');
    // Ordered lists
    s = s.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
    // Paragraphs (group consecutive non-tagged lines)
    s = s.split(/\n\n+/).map(para => {
      if (/^<(h\d|ul|ol|li|pre|blockquote|hr|table)/.test(para.trim())) return para;
      if (para.trim() === '') return '';
      return `<p>${para.replace(/\n/g, '<br>')}</p>`;
    }).join('');
    return s;
  }
  function renderTable(text) {
    // Match GFM table blocks
    const re = /(^|\n)((?:\|[^\n]+\|\n)+\|[^\n]+\|)(\n|$)/g;
    return text.replace(re, (match, lead, tableBlock, trail) => {
      const lines = tableBlock.trim().split('\n');
      if (lines.length < 2) return match;
      // Detect separator row
      const sep = lines[1];
      if (!/^\|?[\s:|-]+\|[\s:|-]+\|?$/.test(sep)) return match;
      const parseRow = (row) => row.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const headerCells = parseRow(lines[0]);
      const bodyRows = lines.slice(2).map(parseRow);
      const thead = `<thead><tr>${headerCells.map(c => `<th>${c}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
      return `${lead}<table>${thead}${tbody}</table>${trail}`;
    });
  }

  /* ---------- Send / stream ---------- */
  function setInputEnabled(enabled) {
    document.getElementById('composer-input').disabled = !enabled;
    document.getElementById('send-btn').style.display   = enabled ? '' : 'none';
    document.getElementById('stop-btn').style.display   = enabled ? 'none' : '';
    isStreaming = !enabled;
  }

  async function send() {
    const input = document.getElementById('composer-input');
    const text = input.value.trim();
    if (!text || isStreaming) return;

    const chat = currentChat();
    if (!chat) return;

    // Add user message
    chat.messages.push({ role: 'user', content: text });
    if (chat.title === 'New chat') {
      chat.title = text.slice(0, 40) + (text.length > 40 ? '…' : '');
    }
    input.value = '';
    autoGrow(input);
    saveChats();
    renderSidebar();
    renderMessages();

    // Compose request
    const s = Settings.load();
    const messages = [];
    if (s.systemPrompt) messages.push({ role: 'system', content: s.systemPrompt });
    for (const m of chat.messages) {
      if (m.role === 'error') continue;
      messages.push({ role: m.role, content: m.content });
    }

    // Add empty assistant message that we'll fill
    const aiIdx = chat.messages.length;
    chat.messages.push({ role: 'assistant', content: '', provider: null });
    renderMessages();

    abortController = new AbortController();
    setInputEnabled(false);
    document.getElementById('composer-status').textContent = 'Generating…';

    const scroll = document.getElementById('chat-scroll');
    let lastScroll = scroll.scrollTop + scroll.clientHeight;
    const scrollBottom = scroll.scrollHeight - lastScroll < 80;
    let firstToken = true;

    try {
      await g4fAPI.chat({
        messages,
        model: s.defaultModel,
        provider: s.defaultProvider || undefined,
        stream: s.stream,
        temperature: s.temperature,
        max_tokens: s.maxTokens,
        signal: abortController.signal,
        onToken: (delta) => {
          chat.messages[aiIdx].content += delta;
          // Get provider from connection metadata once we have it
          updateStreamingMessage(chat.messages[aiIdx], firstToken);
          if (firstToken) {
            firstToken = false;
            document.getElementById('composer-status').textContent = 'Streaming…';
          }
          if (scrollBottom) scroll.scrollTop = scroll.scrollHeight;
        },
        onDone: (full, meta) => {
          if (meta?.provider) chat.messages[aiIdx].provider = meta.provider;
          // If non-streaming or onToken never fired, set content
          if (!full && !chat.messages[aiIdx].content) {
            chat.messages[aiIdx].content = full;
          }
          if (full && !chat.messages[aiIdx].content) {
            chat.messages[aiIdx].content = full;
          }
          saveChats();
          renderMessages();
        },
      });

      // If non-streaming, the call returned the full response
      if (!s.stream) {
        // chat() returned a resolved object — handle it
        // (onDone handled streaming; for non-stream, we patch here)
        // Actually for non-streaming, onDone is called with the content.
      }
      document.getElementById('composer-status').textContent = 'Ready';
    } catch (err) {
      if (err.name === 'AbortError') {
        chat.messages[aiIdx].content += '\n\n(stopped by user)';
      } else {
        chat.messages[aiIdx] = {
          role: 'error',
          content: `${err.message}\n\nTry a different provider in Settings, or wait and retry. See Docs → Troubleshooting.`,
        };
        Guidance.announceWarn('Last request failed');
      }
      saveChats();
      renderMessages();
      document.getElementById('composer-status').textContent = 'Error';
    } finally {
      setInputEnabled(true);
      abortController = null;
      input.focus();
      // Re-check connection after errors
      App.pollConnection();
    }
  }

  function updateStreamingMessage(msg, firstToken) {
    const msgsEl = document.getElementById('messages');
    const lastMsgEl = msgsEl.lastElementChild;
    if (!lastMsgEl) return;
    const contentEl = lastMsgEl.querySelector('.message-content');
    if (firstToken) {
      contentEl.classList.add('streaming-cursor');
      contentEl.innerHTML = '';
    }
    contentEl.innerHTML = renderMarkdown(msg.content || '');
    const scroll = document.getElementById('chat-scroll');
    scroll.scrollTop = scroll.scrollHeight;
  }

  function stop() {
    if (abortController) abortController.abort();
  }

  function regenerate() {
    const chat = currentChat();
    if (!chat || chat.messages.length < 2) return;
    // Remove last assistant message; keep last user message; re-send
    if (chat.messages[chat.messages.length - 1].role === 'assistant' ||
        chat.messages[chat.messages.length - 1].role === 'error') {
      chat.messages.pop();
      saveChats();
      renderMessages();
    }
    // Remove the last user message from the array temporarily, then resend it
    const lastUser = chat.messages.pop();
    document.getElementById('composer-input').value = lastUser.content;
    send();
  }

  function clearChat() {
    const chat = currentChat();
    if (!chat) return;
    if (chat.messages.length === 0) return;
    if (!confirm('Clear all messages in this chat?')) return;
    chat.messages = [];
    saveChats();
    renderMessages();
  }

  /* ---------- Composer ---------- */
  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }

  function init() {
    loadChats();
    if (Object.keys(chats).length === 0) newChat();
    else currentChatId = Object.keys(chats).sort((a,b) => chats[b].createdAt - chats[a].createdAt)[0];

    renderSidebar();
    renderMessages();

    const input = document.getElementById('composer-input');
    input.addEventListener('input', () => {
      autoGrow(input);
      document.getElementById('send-btn').disabled = !input.value.trim() && !isStreaming;
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });
    document.getElementById('send-btn').addEventListener('click', send);
    document.getElementById('stop-btn').addEventListener('click', stop);
    document.getElementById('new-chat-btn').addEventListener('click', newChat);
    document.getElementById('clear-chat-btn').addEventListener('click', clearChat);
    document.getElementById('regenerate-btn').addEventListener('click', regenerate);
    document.getElementById('chat-search').addEventListener('input', (e) => {
      renderSidebar(e.target.value);
    });
    document.getElementById('stream-toggle').addEventListener('change', (e) => {
      Settings.save({ stream: e.target.checked });
    });

    // Sync stream toggle with settings
    document.getElementById('stream-toggle').checked = Settings.load().stream;

    // Example prompts
    document.querySelectorAll('.example-prompt').forEach(b => {
      b.addEventListener('click', () => {
        input.value = b.dataset.prompt;
        autoGrow(input);
        document.getElementById('send-btn').disabled = false;
        input.focus();
      });
    });

    // Apply default model/provider to UI selects (chat tab)
    document.addEventListener('g4f:settings-saved', () => {
      const s = Settings.load();
      const modelSel = document.getElementById('model-select');
      const provSel  = document.getElementById('provider-select');
      if (modelSel) modelSel.value = s.defaultModel;
      if (provSel)  provSel.value  = s.defaultProvider;
      document.getElementById('stream-toggle').checked = s.stream;
      document.getElementById('sidebar-model').textContent = s.defaultModel;
      document.getElementById('sidebar-provider').textContent = s.defaultProvider || 'auto';
    });
  }

  return { init, send, stop, newChat, regenerate };
})();
