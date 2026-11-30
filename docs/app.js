(function () {
  const chapters = window.KOREAN_CHAPTERS || [];
  let currentChapterId = chapters[0]?.id || 'L1';
  let currentTab = 'overview'; // overview | grammar | vocab
  let vocabSearch = '';
  let flashcardMode = false;
  let flashcardIdx = 0;
  let flashcardFlipped = false;

  // Chat state
  let chatHistory = [];
  const STORAGE_KEYS = {
    theme: 'kr_wiki_theme',
    provider: 'kr_wiki_provider',
    model: 'kr_wiki_model',
    apiKey: 'kr_wiki_api_key'
  };

  // DOM refs
  const chapterNav = document.getElementById('chapterNav');
  const chapterContainer = document.getElementById('chapterContainer');
  const totalStats = document.getElementById('totalStats');
  const sidebar = document.getElementById('sidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const menuToggle = document.getElementById('menuToggle');
  const themeToggle = document.getElementById('themeToggle');
  const themeToggleMobile = document.getElementById('themeToggleMobile');
  const themeIcon = document.getElementById('themeIcon');

  // Chat DOM refs
  const chatFab = document.getElementById('chatFab');
  const chatDrawer = document.getElementById('chatDrawer');
  const expandChatBtn = document.getElementById('expandChatBtn');
  const closeChatBtn = document.getElementById('closeChatBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const settingsToggleBtn = document.getElementById('settingsToggleBtn');
  const apiSettingsPanel = document.getElementById('apiSettingsPanel');
  const providerSelect = document.getElementById('providerSelect');
  const modelInput = document.getElementById('modelInput');
  const apiKeyInput = document.getElementById('apiKeyInput');
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const keyStatus = document.getElementById('keyStatus');
  const chatMessages = document.getElementById('chatMessages');
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  const chatContextBadge = document.getElementById('chatContextBadge');

  // Theme
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    const icon = theme === 'dark' ? '☀️' : '🌙';
    themeIcon.textContent = icon;
    if (themeToggleMobile) themeToggleMobile.textContent = icon;
  }

  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(savedTheme);

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }
  themeToggle.addEventListener('click', toggleTheme);
  themeToggleMobile.addEventListener('click', toggleTheme);

  // Mobile sidebar
  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('open');
  }
  menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    sidebarOverlay.classList.toggle('open');
  });
  sidebarOverlay.addEventListener('click', closeSidebar);

  // Speech synthesis (Korean TTS)
  window.speakKorean = function (text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ko-KR';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  function getCurrentChapter() {
    return chapters.find((c) => c.id === currentChapterId) || chapters[0];
  }

  // Render Sidebar
  function renderNav() {
    const totalVocab = chapters.reduce((acc, c) => acc + c.vocab.length, 0);
    totalStats.textContent = `${chapters.length} 課 · ${totalVocab} 單字`;

    chapterNav.innerHTML = chapters
      .map(
        (c) => `
      <button class="nav-item ${c.id === currentChapterId ? 'active' : ''}" data-id="${c.id}">
        <span class="nav-num">${c.id}</span>
        <div class="nav-titles">
          <span class="nav-zh">${c.zhTitle}</span>
          <span class="nav-kr">${c.krTitle}</span>
        </div>
      </button>
    `
      )
      .join('');

    chapterNav.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentChapterId = btn.dataset.id;
        vocabSearch = '';
        flashcardMode = false;
        flashcardIdx = 0;
        flashcardFlipped = false;
        renderNav();
        renderChapter();
        updateChatBadge();
        closeSidebar();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderChapter() {
    const ch = getCurrentChapter();
    if (!ch) return;

    let bodyHtml = '';

    if (currentTab === 'overview') {
      const dialoguesHtml = ch.dialogues
        .map(
          (d) => `
        <div class="card">
          <h3>💬 ${escapeHtml(d.title)}</h3>
          ${d.lines
            .map(
              (ln) => `
            <div class="dialogue-line">
              <div>
                <div class="dialogue-speaker">${escapeHtml(ln.speaker)}</div>
                <div class="dialogue-kr">${escapeHtml(ln.kr)}</div>
                <div class="dialogue-zh">${escapeHtml(ln.zh)}</div>
              </div>
              <button class="speak-btn" title="朗讀韓文" onclick="speakKorean('${escapeHtml(ln.kr).replace(/'/g, "\\'")}')">🔊</button>
            </div>
          `
            )
            .join('')}
        </div>
      `
        )
        .join('');

      const pronHtml = `
        <div class="card">
          <h3>🎙️ 發音重點：${escapeHtml(ch.pronunciation.title)}</h3>
          <p class="grammar-summary">${escapeHtml(ch.pronunciation.desc)}</p>
          <ul class="grammar-rules">
            ${ch.pronunciation.examples.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
          </ul>
        </div>
      `;

      const cultureHtml = `
        <div class="card">
          <h3>🏯 韓國文化：${escapeHtml(ch.culture.title)}</h3>
          <p class="grammar-summary" style="margin-bottom:0">${escapeHtml(ch.culture.desc)}</p>
        </div>
      `;

      bodyHtml = dialoguesHtml + pronHtml + cultureHtml;
    } else if (currentTab === 'grammar') {
      bodyHtml = ch.grammar
        .map(
          (g, idx) => `
        <div class="card">
          <h3>📌 文法 ${idx + 1}：${escapeHtml(g.title)}</h3>
          <p class="grammar-summary">${escapeHtml(g.summary)}</p>
          <ul class="grammar-rules">
            ${g.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
          </ul>
          <div class="example-box">
            ${g.examples
              .map(
                (ex) => `
              <div class="example-row">
                <div>
                  <div class="dialogue-kr">${escapeHtml(ex.kr)}</div>
                  <div class="dialogue-zh">${escapeHtml(ex.zh)}</div>
                </div>
                <button class="speak-btn" title="朗讀例句" onclick="speakKorean('${escapeHtml(ex.kr).replace(/'/g, "\\'")}')">🔊</button>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
        )
        .join('');
    } else if (currentTab === 'vocab') {
      const q = vocabSearch.trim().toLowerCase();
      const filtered = ch.vocab.filter(
        (v) =>
          !q ||
          v.kr.toLowerCase().includes(q) ||
          v.rom.toLowerCase().includes(q) ||
          v.zh.toLowerCase().includes(q)
      );

      let vocabContent = '';
      if (flashcardMode && filtered.length > 0) {
        if (flashcardIdx >= filtered.length) flashcardIdx = 0;
        const item = filtered[flashcardIdx];
        vocabContent = `
          <div class="flashcard-wrap">
            <div class="flashcard" id="flashcardEl">
              <div class="flashcard-kr">${escapeHtml(item.kr)}</div>
              <div class="flashcard-rom">${escapeHtml(item.rom)}</div>
              ${
                flashcardFlipped
                  ? `<div class="flashcard-zh">${escapeHtml(item.zh)}</div>`
                  : `<div class="flashcard-hint">點擊卡片查看中文意思</div>`
              }
            </div>
            <div class="flashcard-controls">
              <button class="btn-outline" id="fcPrev">← 上一個</button>
              <button class="btn-outline" onclick="speakKorean('${escapeHtml(item.kr).replace(/'/g, "\\'")}')">🔊 發音</button>
              <span style="font-size:0.85rem;color:var(--text-muted)">${flashcardIdx + 1} / ${filtered.length}</span>
              <button class="btn-outline" id="fcNext">下一個 →</button>
            </div>
          </div>
        `;
      } else {
        vocabContent = `
          <div class="vocab-table-wrap">
            <table class="vocab-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>韓文單字</th>
                  <th>羅馬拼音</th>
                  <th>中文意思</th>
                  <th>發音</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map(
                    (v, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td class="vocab-kr">${escapeHtml(v.kr)}</td>
                    <td class="vocab-rom">${escapeHtml(v.rom)}</td>
                    <td>${escapeHtml(v.zh)}${v.note ? `<br><small style="color:var(--text-muted)">${escapeHtml(v.note)}</small>` : ''}</td>
                    <td><button class="speak-btn" onclick="speakKorean('${escapeHtml(v.kr).replace(/'/g, "\\'")}')">🔊</button></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      }

      bodyHtml = `
        <div class="card">
          <div class="vocab-toolbar">
            <input id="vocabSearchInput" class="search-input" type="text" placeholder="搜尋本課單字（韓文、拼音或中文）..." value="${escapeHtml(vocabSearch)}" />
            <button id="flashcardToggleBtn" class="btn-outline ${flashcardMode ? 'active' : ''}">
              ${flashcardMode ? '📋 切換回列表' : '🃏 閃卡抽考模式'}
            </button>
          </div>
          ${vocabContent}
        </div>
      `;
    }

    chapterContainer.innerHTML = `
      <section class="chapter-hero">
        <div class="hero-eyebrow">${escapeHtml(ch.id)} · ${escapeHtml(ch.krTitle)}</div>
        <h2>${escapeHtml(ch.zhTitle)}</h2>
        <p class="goal">${escapeHtml(ch.goal)}</p>
      </section>

      <div class="tabs">
        <button class="tab-btn ${currentTab === 'overview' ? 'active' : ''}" data-tab="overview">📖 課文・發音・文化</button>
        <button class="tab-btn ${currentTab === 'grammar' ? 'active' : ''}" data-tab="grammar">📌 核心文法 (${ch.grammar.length})</button>
        <button class="tab-btn ${currentTab === 'vocab' ? 'active' : ''}" data-tab="vocab">🔤 本課單字表 (${ch.vocab.length})</button>
      </div>

      ${bodyHtml}
    `;

    chapterContainer.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentTab = btn.dataset.tab;
        renderChapter();
      });
    });

    const searchInput = document.getElementById('vocabSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        vocabSearch = e.target.value;
        flashcardIdx = 0;
        flashcardFlipped = false;
        renderChapter();
        const el = document.getElementById('vocabSearchInput');
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }

    const fcToggle = document.getElementById('flashcardToggleBtn');
    if (fcToggle) {
      fcToggle.addEventListener('click', () => {
        flashcardMode = !flashcardMode;
        flashcardFlipped = false;
        renderChapter();
      });
    }

    const fcEl = document.getElementById('flashcardEl');
    if (fcEl) {
      fcEl.addEventListener('click', () => {
        flashcardFlipped = !flashcardFlipped;
        renderChapter();
      });
    }
    const fcPrev = document.getElementById('fcPrev');
    if (fcPrev) {
      fcPrev.addEventListener('click', () => {
        flashcardIdx = (flashcardIdx - 1 + ch.vocab.length) % ch.vocab.length;
        flashcardFlipped = false;
        renderChapter();
      });
    }
    const fcNext = document.getElementById('fcNext');
    if (fcNext) {
      fcNext.addEventListener('click', () => {
        flashcardIdx = (flashcardIdx + 1) % ch.vocab.length;
        flashcardFlipped = false;
        renderChapter();
      });
    }
  }

  // ==================== Cute AI Tutor ====================
  function updateChatBadge() {
    const ch = getCurrentChapter();
    if (ch) chatContextBadge.textContent = `目前陪伴：${ch.zhTitle}`;
  }

  function loadSettings() {
    const provider = localStorage.getItem(STORAGE_KEYS.provider) || 'gemini';
    const defaultModel = provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini';
    const model = localStorage.getItem(STORAGE_KEYS.model) || defaultModel;
    const key = localStorage.getItem(STORAGE_KEYS.apiKey) || '';

    providerSelect.value = provider;
    modelInput.value = model;
    apiKeyInput.value = key;
    keyStatus.textContent = key ? `✅ 已儲存 ${provider.toUpperCase()} Key` : '⚠️ 尚未設定 API Key';
  }

  providerSelect.addEventListener('change', () => {
    const p = providerSelect.value;
    modelInput.value = p === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini';
  });

  saveSettingsBtn.addEventListener('click', () => {
    localStorage.setItem(STORAGE_KEYS.provider, providerSelect.value);
    localStorage.setItem(STORAGE_KEYS.model, modelInput.value.trim() || (providerSelect.value === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'));
    localStorage.setItem(STORAGE_KEYS.apiKey, apiKeyInput.value.trim());
    loadSettings();
    apiSettingsPanel.classList.remove('open');
    appendMessage('bot', '設定好囉！(ﾉ>ω<)ﾉ 現在可以開始跟我練習韓文了！');
  });

  settingsToggleBtn.addEventListener('click', () => {
    apiSettingsPanel.classList.toggle('open');
  });

  chatFab.addEventListener('click', () => {
    chatDrawer.classList.toggle('open');
    if (chatDrawer.classList.contains('open') && chatMessages.children.length === 0) {
      appendMessage(
        'bot',
        '안녕하세요! 我是你的可愛韓文小老師「年糕老師 떡쌤」🍡\n\n點右上角 ⚙️ 輸入 Gemini 或 OpenAI 的 API Key，我就可以陪你練習目前章節的單字、文法跟情境對話喔！'
      );
    }
  });

  closeChatBtn.addEventListener('click', () => chatDrawer.classList.remove('open'));
  expandChatBtn.addEventListener('click', () => {
    const isExpanded = chatDrawer.classList.toggle('expanded');
    expandChatBtn.textContent = isExpanded ? '⤡' : '⤢';
    expandChatBtn.title = isExpanded ? '還原對話框大小' : '放大對話框';
  });
  clearChatBtn.addEventListener('click', () => {
    chatHistory = [];
    chatMessages.innerHTML = '';
    appendMessage('bot', '對話已清空！我們繼續加油吧 화이팅! 💪🍡');
  });

  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `msg ${role}`;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return div;
  }

  function buildSystemPrompt() {
    const ch = getCurrentChapter();
    const grammarList = ch.grammar.map((g) => `- ${g.title}: ${g.summary}`).join('\n');
    const vocabSample = ch.vocab
      .slice(0, 35)
      .map((v) => `${v.kr}(${v.zh})`)
      .join('、');

    return `你是「年糕老師 떡쌤」，一位超級可愛、溫柔、有耐心的韓文學習小助手，講話帶點可愛顏文字或 emoji（但不要過度影響閱讀）。
請使用繁體中文回答，並在韓文句子旁適時附上中文翻譯或簡單發音提示。
使用者目前正在閱讀《高麗大學韓國語 1》的「${ch.zhTitle}（${ch.krTitle}）」。
本課學習目標：${ch.goal}
本課核心文法：
${grammarList}
本課重點單字：${vocabSample}

請緊扣本課內容協助使用者學習、出題測驗、糾正韓文造句或進行角色扮演對話。回答保持簡潔清晰。`;
  }

  async function callAI(userText) {
    const provider = localStorage.getItem(STORAGE_KEYS.provider) || 'gemini';
    const model = localStorage.getItem(STORAGE_KEYS.model) || (provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
    const apiKey = localStorage.getItem(STORAGE_KEYS.apiKey) || '';

    if (!apiKey) {
      apiSettingsPanel.classList.add('open');
      return '還沒設定 API Key 喔！請先在上方輸入你的 Gemini 或 OpenAI API Key 並按「儲存設定」🍡';
    }

    const systemPrompt = buildSystemPrompt();

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const contents = [
        ...chatHistory.map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }]
        })),
        { role: 'user', parts: [{ text: userText }] }
      ];
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || `HTTP ${res.status}`);
      }
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '（沒有收到回覆）';
    } else {
      const url = 'https://api.openai.com/v1/chat/completions';
      const messages = [
        { role: 'system', content: systemPrompt },
        ...chatHistory.map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.text
        })),
        { role: 'user', content: userText }
      ];
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ model, messages })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || `HTTP ${res.status}`);
      }
      return data.choices?.[0]?.message?.content || '（沒有收到回覆）';
    }
  }

  async function sendUserMessage(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    appendMessage('user', trimmed);
    chatInput.value = '';
    sendBtn.disabled = true;

    const thinkingEl = appendMessage('bot', '年糕老師思考中... 🍡✨');
    try {
      const reply = await callAI(trimmed);
      thinkingEl.textContent = reply;
      chatHistory.push({ role: 'user', text: trimmed }, { role: 'bot', text: reply });
      if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20);
    } catch (err) {
      thinkingEl.textContent = `哎呀，連線失敗了 (；´д｀)ゞ\n錯誤訊息：${err.message}\n請確認 API Key 與模型名稱是否正確喔！`;
    } finally {
      sendBtn.disabled = false;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendUserMessage(chatInput.value);
  });

  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sendUserMessage(btn.dataset.prompt);
    });
  });

  // Init
  loadSettings();
  renderNav();
  renderChapter();
  updateChatBadge();
})();
