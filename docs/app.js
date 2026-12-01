(function () {
  const chapters = window.KOREAN_CHAPTERS || [];
  let currentChapterId = chapters[0]?.id || 'L1';
  let currentTab = 'overview'; // overview | grammar | listening | vocab | quiz
  let maskMode = 'none'; // none | zh | kr
  let vocabSearch = '';
  let flashcardMode = false;
  let flashcardOnlyUnmastered = false;
  let flashcardIdx = 0;
  let flashcardFlipped = false;
  let quizAnswers = {}; // { "L1-0": selectedIdx }

  // Chat state
  let chatHistory = [];
  const STORAGE_KEYS = {
    theme: 'kr_wiki_theme',
    ttsRate: 'kr_wiki_tts_rate',
    mastered: 'kr_wiki_mastered_v1',
    provider: 'kr_wiki_provider',
    model: 'kr_wiki_model',
    apiKey: 'kr_wiki_api_key'
  };

  let ttsRate = parseFloat(localStorage.getItem(STORAGE_KEYS.ttsRate) || '0.75');
  let masteredSet = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.mastered) || '[]'));

  function saveMastered() {
    localStorage.setItem(STORAGE_KEYS.mastered, JSON.stringify([...masteredSet]));
  }

  function vocabKey(chId, kr) {
    return `${chId}::${kr}`;
  }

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
  const globalSearchInput = document.getElementById('globalSearchInput');
  const globalSearchResults = document.getElementById('globalSearchResults');
  const speedPills = document.getElementById('speedPills');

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

  const savedTheme =
    localStorage.getItem(STORAGE_KEYS.theme) ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(savedTheme);

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }
  themeToggle.addEventListener('click', toggleTheme);
  themeToggleMobile.addEventListener('click', toggleTheme);

  // Speed Control
  function updateSpeedUI() {
    speedPills.querySelectorAll('.speed-pill').forEach((btn) => {
      btn.classList.toggle('active', parseFloat(btn.dataset.rate) === ttsRate);
    });
  }
  speedPills.querySelectorAll('.speed-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      ttsRate = parseFloat(btn.dataset.rate);
      localStorage.setItem(STORAGE_KEYS.ttsRate, String(ttsRate));
      updateSpeedUI();
    });
  });
  updateSpeedUI();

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

  // Speech synthesis (Korean TTS with selectable speed)
  window.speakKorean = function (text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ko-KR';
    utter.rate = ttsRate;
    window.speechSynthesis.speak(utter);
  };

  function getCurrentChapter() {
    return chapters.find((c) => c.id === currentChapterId) || chapters[0];
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Global Search across L1~L6
  globalSearchInput.addEventListener('input', () => {
    const q = globalSearchInput.value.trim().toLowerCase();
    if (!q) {
      globalSearchResults.classList.remove('open');
      globalSearchResults.innerHTML = '';
      return;
    }
    const matches = [];
    for (const ch of chapters) {
      for (const g of ch.grammar) {
        if (g.title.toLowerCase().includes(q) || g.summary.toLowerCase().includes(q)) {
          matches.push({ chId: ch.id, tab: 'grammar', label: `📌 ${g.title}`, sub: `${ch.id} 文法 · ${g.summary.slice(0, 26)}...` });
        }
      }
      for (const v of ch.vocab) {
        if (v.kr.toLowerCase().includes(q) || v.rom.toLowerCase().includes(q) || v.zh.toLowerCase().includes(q)) {
          matches.push({ chId: ch.id, tab: 'vocab', label: `${v.kr} — ${v.zh}`, sub: `${ch.id} 單字 · ${v.rom}` });
        }
      }
    }

    if (matches.length === 0) {
      globalSearchResults.innerHTML = `<div style="padding:10px;font-size:0.8rem;color:var(--text-muted)">找不到符合「${escapeHtml(q)}」的結果</div>`;
    } else {
      globalSearchResults.innerHTML = matches
        .slice(0, 15)
        .map(
          (m, idx) => `
        <button class="search-result-item" data-idx="${idx}">
          <span class="search-result-meta">${escapeHtml(m.sub)}</span>
          <span>${escapeHtml(m.label)}</span>
        </button>
      `
        )
        .join('');
      globalSearchResults.querySelectorAll('.search-result-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = matches[parseInt(btn.dataset.idx, 10)];
          currentChapterId = item.chId;
          currentTab = item.tab;
          vocabSearch = item.tab === 'vocab' ? q : '';
          globalSearchResults.classList.remove('open');
          globalSearchInput.value = '';
          renderNav();
          renderChapter();
          updateChatBadge();
          closeSidebar();
        });
      });
    }
    globalSearchResults.classList.add('open');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.global-search-box')) {
      globalSearchResults.classList.remove('open');
    }
  });

  // Render Sidebar
  function renderNav() {
    const totalVocab = chapters.reduce((acc, c) => acc + c.vocab.length, 0);
    const totalMastered = chapters.reduce(
      (acc, c) => acc + c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length,
      0
    );
    totalStats.textContent = `6 課 · 已熟練 ${totalMastered} / ${totalVocab} 詞`;

    chapterNav.innerHTML = chapters
      .map((c) => {
        const mCount = c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length;
        return `
      <button class="nav-item ${c.id === currentChapterId ? 'active' : ''}" data-id="${c.id}">
        <span class="nav-num">${c.id}</span>
        <div class="nav-titles">
          <span class="nav-zh">${c.zhTitle}</span>
          <span class="nav-kr">${c.krTitle} · ⭐${mCount}/${c.vocab.length}</span>
        </div>
      </button>
    `;
      })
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

  function renderMaskToolbar() {
    return `
      <div class="mask-toolbar">
        <span style="font-size:0.82rem;color:var(--text-muted);font-weight:600">👁️ 練習遮罩：</span>
        <button class="btn-outline ${maskMode === 'none' ? 'active' : ''}" data-mask="none">顯示全部</button>
        <button class="btn-outline ${maskMode === 'zh' ? 'active' : ''}" data-mask="zh">遮罩中文（練聽讀）</button>
        <button class="btn-outline ${maskMode === 'kr' ? 'active' : ''}" data-mask="kr">遮罩韓文（練翻譯）</button>
      </div>
    `;
  }

  function renderChapter() {
    const ch = getCurrentChapter();
    if (!ch) return;

    const masteredInCh = ch.vocab.filter((v) => masteredSet.has(vocabKey(ch.id, v.kr))).length;
    const pct = ch.vocab.length ? Math.round((masteredInCh / ch.vocab.length) * 100) : 0;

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
                <div class="dialogue-kr ${maskMode === 'kr' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')">${escapeHtml(ln.kr)}</div>
                <div class="dialogue-zh ${maskMode === 'zh' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')">${escapeHtml(ln.zh)}</div>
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

      bodyHtml = renderMaskToolbar() + dialoguesHtml + pronHtml + cultureHtml;
    } else if (currentTab === 'grammar') {
      const grammarHtml = ch.grammar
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

      const tipsHtml = ch.tips?.length
        ? `
        <div class="card">
          <h3>💡 課本語言小貼士（Language Tips）</h3>
          <ul class="grammar-rules" style="margin-bottom:0">
            ${ch.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        </div>
      `
        : '';

      const tablesHtml = (ch.tables || [])
        .map(
          (tb) => `
        <div class="card">
          <h3>📊 ${escapeHtml(tb.title)}</h3>
          <div class="vocab-table-wrap">
            <table class="ref-table">
              <thead>
                <tr>${tb.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${tb.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
        )
        .join('');

      bodyHtml = grammarHtml + tipsHtml + tablesHtml;
    } else if (currentTab === 'listening') {
      const listenHtml = (ch.listening || [])
        .map(
          (sec) => `
        <div class="card">
          <h3>🎧 ${escapeHtml(sec.title)}</h3>
          ${sec.lines
            .map(
              (ln) => `
            <div class="dialogue-line">
              <div>
                <div class="dialogue-speaker">${escapeHtml(ln.speaker)}</div>
                <div class="dialogue-kr ${maskMode === 'kr' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')">${escapeHtml(ln.kr)}</div>
                <div class="dialogue-zh ${maskMode === 'zh' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')">${escapeHtml(ln.zh)}</div>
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

      const readHtml = (ch.reading || [])
        .map(
          (rd) => `
        <div class="card">
          <h3>📄 ${escapeHtml(rd.title)}</h3>
          <div class="dialogue-line">
            <div>
              <div class="dialogue-kr ${maskMode === 'kr' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')">${escapeHtml(rd.kr)}</div>
              <div class="dialogue-zh ${maskMode === 'zh' ? 'masked-text' : ''}" onclick="this.classList.toggle('revealed')" style="margin-top:8px">${escapeHtml(rd.zh)}</div>
            </div>
            <button class="speak-btn" title="朗讀全文" onclick="speakKorean('${escapeHtml(rd.kr).replace(/'/g, "\\'")}')">🔊</button>
          </div>
        </div>
      `
        )
        .join('');

      bodyHtml = renderMaskToolbar() + listenHtml + readHtml;
    } else if (currentTab === 'vocab') {
      const q = vocabSearch.trim().toLowerCase();
      let filtered = ch.vocab.filter(
        (v) =>
          !q ||
          v.kr.toLowerCase().includes(q) ||
          v.rom.toLowerCase().includes(q) ||
          v.zh.toLowerCase().includes(q)
      );

      if (flashcardMode && flashcardOnlyUnmastered) {
        filtered = filtered.filter((v) => !masteredSet.has(vocabKey(ch.id, v.kr)));
      }

      let vocabContent = '';
      if (flashcardMode) {
        if (filtered.length === 0) {
          vocabContent = `<div style="text-align:center;padding:32px;color:var(--text-muted)">🎉 太棒了！這一課的單字你已經全部標記熟練囉！</div>`;
        } else {
          if (flashcardIdx >= filtered.length) flashcardIdx = 0;
          const item = filtered[flashcardIdx];
          const isM = masteredSet.has(vocabKey(ch.id, item.kr));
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
                <button class="btn-outline ${isM ? 'active' : ''}" id="fcMasterBtn">${isM ? '⭐ 已熟練' : '☆ 標記熟練'}</button>
                <span style="font-size:0.85rem;color:var(--text-muted)">${flashcardIdx + 1} / ${filtered.length}</span>
                <button class="btn-outline" id="fcNext">下一個 →</button>
              </div>
            </div>
          `;
        }
      } else {
        vocabContent = `
          <div class="vocab-table-wrap">
            <table class="vocab-table">
              <thead>
                <tr>
                  <th>熟練</th>
                  <th>韓文單字</th>
                  <th>羅馬拼音</th>
                  <th>中文意思</th>
                  <th>發音</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map((v) => {
                    const isM = masteredSet.has(vocabKey(ch.id, v.kr));
                    return `
                  <tr>
                    <td><button class="star-btn ${isM ? 'mastered' : ''}" data-kr="${escapeHtml(v.kr)}" title="標記已熟練">${isM ? '⭐' : '☆'}</button></td>
                    <td class="vocab-kr">${escapeHtml(v.kr)}</td>
                    <td class="vocab-rom">${escapeHtml(v.rom)}</td>
                    <td>${escapeHtml(v.zh)}${v.note ? `<br><small style="color:var(--text-muted)">${escapeHtml(v.note)}</small>` : ''}</td>
                    <td><button class="speak-btn" onclick="speakKorean('${escapeHtml(v.kr).replace(/'/g, "\\'")}')">🔊</button></td>
                  </tr>
                `;
                  })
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
            ${
              flashcardMode
                ? `<button id="unmasteredOnlyBtn" class="btn-outline ${flashcardOnlyUnmastered ? 'active' : ''}">🎯 只考未熟練</button>`
                : ''
            }
            <button id="flashcardToggleBtn" class="btn-outline ${flashcardMode ? 'active' : ''}">
              ${flashcardMode ? '📋 切換回列表' : '🃏 閃卡抽考模式'}
            </button>
          </div>
          ${vocabContent}
        </div>
      `;
    } else if (currentTab === 'quiz') {
      const qs = ch.quiz || [];
      bodyHtml = qs
        .map((q, idx) => {
          const qKey = `${ch.id}-${idx}`;
          const picked = quizAnswers[qKey];
          const answered = picked !== undefined;
          return `
          <div class="card">
            <div class="quiz-q">Q${idx + 1}. ${escapeHtml(q.q)}</div>
            <div class="quiz-options">
              ${q.options
                .map((opt, oIdx) => {
                  let cls = 'quiz-opt';
                  if (answered) {
                    if (oIdx === q.answer) cls += ' correct';
                    else if (oIdx === picked) cls += ' wrong';
                  }
                  return `<button class="${cls}" data-qkey="${qKey}" data-oidx="${oIdx}" ${answered ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
                })
                .join('')}
            </div>
            ${answered ? `<div class="quiz-explain">${picked === q.answer ? '✅ 答對了！' : '❌ 再記一下喔！'} ${escapeHtml(q.explain)}</div>` : ''}
          </div>
        `;
        })
        .join('');
    }

    chapterContainer.innerHTML = `
      <section class="chapter-hero">
        <div class="hero-eyebrow">${escapeHtml(ch.id)} · ${escapeHtml(ch.krTitle)}</div>
        <h2>${escapeHtml(ch.zhTitle)}</h2>
        <p class="goal">${escapeHtml(ch.goal)}</p>
        <div class="progress-wrap">
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          <span class="progress-text">單字熟練度：${masteredInCh} / ${ch.vocab.length} (${pct}%)</span>
        </div>
      </section>

      <div class="tabs">
        <button class="tab-btn ${currentTab === 'overview' ? 'active' : ''}" data-tab="overview">📖 課文・發音・文化</button>
        <button class="tab-btn ${currentTab === 'grammar' ? 'active' : ''}" data-tab="grammar">📌 文法・貼士・變化表</button>
        <button class="tab-btn ${currentTab === 'listening' ? 'active' : ''}" data-tab="listening">🎧 聽力與閱讀</button>
        <button class="tab-btn ${currentTab === 'vocab' ? 'active' : ''}" data-tab="vocab">🔤 單字表 (${ch.vocab.length})</button>
        <button class="tab-btn ${currentTab === 'quiz' ? 'active' : ''}" data-tab="quiz">✅ 互動測驗 (${(ch.quiz || []).length})</button>
      </div>

      ${bodyHtml}
    `;

    // Bind tabs
    chapterContainer.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentTab = btn.dataset.tab;
        renderChapter();
      });
    });

    // Bind mask buttons
    chapterContainer.querySelectorAll('[data-mask]').forEach((btn) => {
      btn.addEventListener('click', () => {
        maskMode = btn.dataset.mask;
        renderChapter();
      });
    });

    // Bind vocab stars
    chapterContainer.querySelectorAll('.star-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = vocabKey(ch.id, btn.dataset.kr);
        if (masteredSet.has(key)) masteredSet.delete(key);
        else masteredSet.add(key);
        saveMastered();
        renderNav();
        renderChapter();
      });
    });

    // Bind quiz options
    chapterContainer.querySelectorAll('.quiz-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        quizAnswers[btn.dataset.qkey] = parseInt(btn.dataset.oidx, 10);
        renderChapter();
      });
    });

    // Bind vocab search & flashcards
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
        flashcardIdx = 0;
        flashcardFlipped = false;
        renderChapter();
      });
    }

    const unmasteredBtn = document.getElementById('unmasteredOnlyBtn');
    if (unmasteredBtn) {
      unmasteredBtn.addEventListener('click', () => {
        flashcardOnlyUnmastered = !flashcardOnlyUnmastered;
        flashcardIdx = 0;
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

    const fcMasterBtn = document.getElementById('fcMasterBtn');
    if (fcMasterBtn) {
      fcMasterBtn.addEventListener('click', () => {
        const q = vocabSearch.trim().toLowerCase();
        let list = ch.vocab.filter(
          (v) => !q || v.kr.toLowerCase().includes(q) || v.rom.toLowerCase().includes(q) || v.zh.toLowerCase().includes(q)
        );
        if (flashcardOnlyUnmastered) list = list.filter((v) => !masteredSet.has(vocabKey(ch.id, v.kr)));
        const item = list[flashcardIdx];
        if (item) {
          const key = vocabKey(ch.id, item.kr);
          if (masteredSet.has(key)) masteredSet.delete(key);
          else masteredSet.add(key);
          saveMastered();
          renderNav();
          renderChapter();
        }
      });
    }

    const fcPrev = document.getElementById('fcPrev');
    if (fcPrev) {
      fcPrev.addEventListener('click', () => {
        flashcardIdx = Math.max(0, flashcardIdx - 1);
        flashcardFlipped = false;
        renderChapter();
      });
    }
    const fcNext = document.getElementById('fcNext');
    if (fcNext) {
      fcNext.addEventListener('click', () => {
        flashcardIdx += 1;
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
    localStorage.setItem(
      STORAGE_KEYS.model,
      modelInput.value.trim() || (providerSelect.value === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini')
    );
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
    const tipsList = (ch.tips || []).join('\n');
    const vocabSample = ch.vocab
      .slice(0, 40)
      .map((v) => `${v.kr}(${v.zh})`)
      .join('、');

    return `你是「年糕老師 떡쌤」，一位超級可愛、溫柔、有耐心的韓文學習小助手，講話帶點可愛顏文字或 emoji（但不要過度影響閱讀）。
請使用繁體中文回答，並在韓文句子旁適時附上中文翻譯或簡單發音提示。
使用者目前正在閱讀《高麗大學韓國語 1》的「${ch.zhTitle}（${ch.krTitle}）」。
本課學習目標：${ch.goal}
本課核心文法：
${grammarList}
本課語言小貼士：
${tipsList}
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
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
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
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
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
