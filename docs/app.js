(function () {
  const chapters = window.KOREAN_CHAPTERS || [];
  const examData = window.FINAL_EXAM_DATA || {
    examMap: [],
    grammarCheatSheet: [],
    numberCheatSheet: [],
    grammarBank: [],
    translationBank: [],
    checklist: []
  };
  let currentView = 'today'; // 'today' | 'chapter' | 'finalExam' | 'ebook'
  let examTab = 'cheatsheet'; // 'cheatsheet' | 'mock' | 'translation' | 'wrongbook'
  let cheatLessonFilter = 'ALL';

  // E-Textbook PDF Reader state
  const EBOOKS = [
    {
      id: 'textbook',
      title: '📘 高麗大學韓國語 1（繁體中文版）',
      file: 'pdfs/korean-textbook-1.pdf',
      jumps: [
        { label: '目錄', page: 1 },
        { label: 'L1 自我介紹', page: 3 },
        { label: 'L2 日常生活Ⅰ', page: 11 },
        { label: 'L3 買東西', page: 20 },
        { label: 'L4 日常生活Ⅱ', page: 28 },
        { label: 'L5 位置', page: 36 },
        { label: 'L6 飲食', page: 47 },
        { label: '聽力文本', page: 57 },
        { label: '參考答案', page: 60 },
        { label: '詞彙索引', page: 62 }
      ]
    },
    {
      id: 'handout',
      title: '📑 期末考精華講義（16頁）',
      file: 'pdfs/final-exam-handout.pdf',
      jumps: [
        { label: '目錄', page: 1 },
        { label: 'L1', page: 2 },
        { label: 'L2', page: 4 },
        { label: 'L3', page: 6 },
        { label: 'L4', page: 8 },
        { label: 'L5', page: 10 },
        { label: 'L6', page: 12 },
        { label: '語法總表', page: 15 },
        { label: '數字時間卡', page: 16 }
      ]
    },
    {
      id: 'pronunciation',
      title: '🎙️ 發音教材（羅際任老師）',
      file: 'pdfs/pronunciation-guide.pdf',
      jumps: [
        { label: '第 1 頁', page: 1 },
        { label: '第 5 頁', page: 5 },
        { label: '第 10 頁', page: 10 }
      ]
    }
  ];
  let currentEbookId = 'textbook'; // 'textbook' | 'handout' | 'pronunciation' | 'local'
  let ebookPage = 1;
  let localPdfUrl = '';
  let localPdfName = '';

  // Translation drill state
  let transMode = 'zh2kr'; // 'kr2zh' | 'zh2kr'
  let transLessonFilter = 'ALL';
  let transOnlyUnmastered = false;
  let transIdx = 0;
  let transShowHint = false;
  let transShowAns = false;
  let transUserInput = '';

  // Mock exam state
  let mockPaper = null; // { grammar, kr2zh, zh2kr, vocabKr2Zh, vocabZh2Kr }
  let mockAnswers = { grammar: {}, kr2zh: {}, zh2kr: {}, vocabKr2Zh: {}, vocabZh2Kr: {} };
  let mockSelfGrade = { kr2zh: {}, zh2kr: {}, vocabKr2Zh: {} };
  let mockHints = {};
  let mockSubmitted = false;

  // Quick L1-L5 10-word drill state
  let quickVocabSet = null; // { kr2zh: [], zh2kr: [] }
  let quickVocabAns = { kr2zh: {}, zh2kr: {} };
  let quickVocabSubmitted = false;
  let wrongBookFilter = 'ALL';

  let currentChapterId = chapters[0]?.id || 'L1';
  let currentTab = 'overview'; // overview | grammar | listening | vocab | quiz
  let maskMode = 'none'; // none | zh | kr
  let vocabSearch = '';
  let vocabView = 'list'; // list | flashcard | dictation
  let flashcardOnlyUnmastered = false;
  let flashcardIdx = 0;
  let flashcardFlipped = false;
  let flashcardSpeechFeedback = '';
  let quizAnswers = {}; // { "L1-0": selectedIdx }

  // Dictation state
  let dictationType = 'choice'; // choice | spell
  let dictationCurrent = null;
  let dictationOptions = [];
  let dictationResult = null; // { correct: bool, msg: string }

  // Autoplay state
  let autoplayStopFlag = false;
  let activePlayGroup = null;

  // Chat state
  let chatHistory = [];
  const STORAGE_KEYS = {
    theme: 'kr_wiki_theme',
    themeMode: 'kr_wiki_theme_mode',
    quietMode: 'kr_wiki_quiet_mode',
    welcomeDismissed: 'kr_wiki_welcome_dismissed',
    targetDate: 'kr_wiki_exam_target_date',
    ttsRate: 'kr_wiki_tts_rate',
    mastered: 'kr_wiki_mastered_v1',
    notes: 'kr_wiki_notes_v1',
    checklist: 'kr_wiki_exam_checklist_v1',
    wrongBook: 'kr_wiki_wrong_book_v1',
    transDone: 'kr_wiki_trans_done_v1',
    provider: 'kr_wiki_provider',
    model: 'kr_wiki_model',
    apiKey: 'kr_wiki_api_key'
  };

  let ttsRate = parseFloat(localStorage.getItem(STORAGE_KEYS.ttsRate) || '0.75');
  let masteredSet = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.mastered) || '[]'));
  let chapterNotes = JSON.parse(localStorage.getItem(STORAGE_KEYS.notes) || '{}');
  let checklistSet = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.checklist) || '[]'));
  let wrongBook = JSON.parse(localStorage.getItem(STORAGE_KEYS.wrongBook) || '[]');
  let transDoneSet = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.transDone) || '[]'));

  function saveMastered() {
    localStorage.setItem(STORAGE_KEYS.mastered, JSON.stringify([...masteredSet]));
  }
  function saveNotes() {
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(chapterNotes));
  }
  function saveChecklist() {
    localStorage.setItem(STORAGE_KEYS.checklist, JSON.stringify([...checklistSet]));
  }
  function saveWrongBook() {
    localStorage.setItem(STORAGE_KEYS.wrongBook, JSON.stringify(wrongBook));
  }
  function saveTransDone() {
    localStorage.setItem(STORAGE_KEYS.transDone, JSON.stringify([...transDoneSet]));
  }
  function addToWrongBook(item) {
    if (!item || !item.id) return;
    if (!wrongBook.some((w) => w.id === item.id)) {
      wrongBook.unshift({ ...item, addedAt: new Date().toISOString().slice(0, 10) });
      saveWrongBook();
    }
  }
  function removeFromWrongBook(id) {
    wrongBook = wrongBook.filter((w) => w.id !== id);
    saveWrongBook();
  }
  function vocabKey(chId, kr) {
    return `${chId}::${kr}`;
  }

  // DOM refs
  const chapterContainer = document.getElementById('chapterContainer');
  const totalStats = document.getElementById('totalStats');
  const totalStatsPill = document.getElementById('totalStatsPill');
  const topProgLineFill = document.getElementById('topProgLineFill');
  const topExamBadge = document.getElementById('topExamBadge');
  const bottomExamBadge = document.getElementById('bottomExamBadge');
  const brandMascotBtn = document.getElementById('brandMascotBtn');
  const brandHomeBtn = document.getElementById('brandHomeBtn');
  const settingsMenuBtn = document.getElementById('settingsMenuBtn');
  const settingsDropdown = document.getElementById('settingsDropdown');
  const themeModeGroup = document.getElementById('themeModeGroup');
  const themeModeHint = document.getElementById('themeModeHint');
  const quietModeBtn = document.getElementById('quietModeBtn');
  const quietModeStatus = document.getElementById('quietModeStatus');
  const reopenWelcomeBtn = document.getElementById('reopenWelcomeBtn');
  const toastEl = document.getElementById('toast');
  const globalSearchInput = document.getElementById('globalSearchInput');
  const globalSearchResults = document.getElementById('globalSearchResults');
  const speedPills = document.getElementById('speedPills');
  const exportDataBtn = document.getElementById('exportDataBtn');
  const importDataBtn = document.getElementById('importDataBtn');
  const importFileInput = document.getElementById('importFileInput');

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
  const chatMicBtn = document.getElementById('chatMicBtn');
  const sendBtn = document.getElementById('sendBtn');
  const chatContextBadge = document.getElementById('chatContextBadge');

  // Toast helper (2.2s auto-dismiss)
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // Dual Glass Theme (auto by hour / cream / glass)
  function resolveTheme(mode) {
    if (mode === 'cream' || mode === 'glass') return mode;
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? 'cream' : 'glass';
  }

  function getSavedThemeMode() {
    const mode = localStorage.getItem(STORAGE_KEYS.themeMode);
    if (mode === 'auto' || mode === 'cream' || mode === 'glass') return mode;
    const legacy = localStorage.getItem(STORAGE_KEYS.theme);
    if (legacy === 'dark' || legacy === 'glass') return 'glass';
    if (legacy === 'light' || legacy === 'cream') return 'cream';
    return 'auto';
  }

  function applyThemeMode(mode, notify = false) {
    const resolved = resolveTheme(mode);
    document.documentElement.setAttribute('data-theme', resolved);
    localStorage.setItem(STORAGE_KEYS.themeMode, mode);
    localStorage.setItem(STORAGE_KEYS.theme, resolved);
    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', resolved === 'glass' ? '#09090b' : '#f6f1e7');
    if (themeModeGroup) {
      themeModeGroup.querySelectorAll('[data-theme-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.themeMode === mode);
      });
    }
    if (themeModeHint) {
      if (mode === 'auto') {
        themeModeHint.textContent = `依時段自動切換（目前：${resolved === 'cream' ? '日間奶油玻璃' : '夜間深色玻璃'}）`;
      } else if (mode === 'cream') {
        themeModeHint.textContent = '已鎖定日間奶油玻璃主題';
      } else {
        themeModeHint.textContent = '已鎖定夜間深色玻璃主題';
      }
    }
    if (notify) {
      const labels = { auto: '主題：依時段自動切換', cream: '已切換為奶油玻璃主題', glass: '已切換為深色玻璃主題' };
      showToast(labels[mode] || '已更新主題');
    }
  }

  applyThemeMode(getSavedThemeMode(), false);

  if (themeModeGroup) {
    themeModeGroup.querySelectorAll('[data-theme-mode]').forEach((btn) => {
      btn.addEventListener('click', () => applyThemeMode(btn.dataset.themeMode, true));
    });
  }

  // Quiet Mode (reduce motion)
  function applyQuietMode(isQuiet) {
    if (isQuiet) {
      document.documentElement.setAttribute('data-quiet', '1');
      localStorage.setItem(STORAGE_KEYS.quietMode, '1');
    } else {
      document.documentElement.removeAttribute('data-quiet');
      localStorage.removeItem(STORAGE_KEYS.quietMode);
    }
    if (quietModeStatus) {
      quietModeStatus.textContent = isQuiet ? '開' : '關';
      quietModeStatus.classList.toggle('on', isQuiet);
    }
  }
  applyQuietMode(localStorage.getItem(STORAGE_KEYS.quietMode) === '1');
  if (quietModeBtn) {
    quietModeBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-quiet') !== '1';
      applyQuietMode(next);
      showToast(next ? '已開啟安靜模式（減少動畫）' : '已關閉安靜模式');
    });
  }

  // Settings Gear Dropdown
  function closeSettingsDropdown() {
    if (!settingsDropdown || !settingsMenuBtn) return;
    settingsDropdown.classList.remove('open');
    settingsDropdown.setAttribute('aria-hidden', 'true');
    settingsMenuBtn.setAttribute('aria-expanded', 'false');
  }
  if (settingsMenuBtn && settingsDropdown) {
    settingsMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !settingsDropdown.classList.contains('open');
      settingsDropdown.classList.toggle('open', willOpen);
      settingsDropdown.setAttribute('aria-hidden', String(!willOpen));
      settingsMenuBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#settingsMenuWrap')) closeSettingsDropdown();
    });
  }

  if (reopenWelcomeBtn) {
    reopenWelcomeBtn.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEYS.welcomeDismissed);
      closeSettingsDropdown();
      switchView('today');
      showToast('已重新顯示歡迎卡');
    });
  }

  // Brand mascot clicks -> open AI tutor; Brand title -> Today Hub
  if (brandMascotBtn) {
    brandMascotBtn.addEventListener('click', () => {
      if (chatDrawer) {
        const willOpen = !chatDrawer.classList.contains('open');
        chatDrawer.classList.toggle('open', willOpen);
        chatDrawer.setAttribute('aria-hidden', String(!willOpen));
        if (willOpen && chatInput) chatInput.focus();
      }
    });
  }
  if (brandHomeBtn) {
    const goHome = () => switchView('today');
    brandHomeBtn.addEventListener('click', goHome);
    brandHomeBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        goHome();
      }
    });
  }
  if (totalStatsPill) {
    totalStatsPill.addEventListener('click', () => {
      switchView('today');
      setTimeout(() => {
        const el = document.getElementById('chapterMapSection');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    });
  }

  // Virtual Keyboard avoidance on mobile
  if (window.visualViewport) {
    const baseHeight = window.innerHeight;
    window.visualViewport.addEventListener('resize', () => {
      const isKb = window.innerWidth <= 768 && window.visualViewport.height < baseHeight * 0.78;
      document.body.classList.toggle('kb-open', isKb);
    });
  }
  document.addEventListener('focusin', (e) => {
    if (window.innerWidth <= 768 && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      document.body.classList.add('kb-open');
    }
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) {
        document.body.classList.remove('kb-open');
      }
    }, 120);
  });

  // Speed Control
  function updateSpeedUI() {
    if (!speedPills) return;
    speedPills.querySelectorAll('.speed-pill').forEach((btn) => {
      btn.classList.toggle('active', parseFloat(btn.dataset.rate) === ttsRate);
    });
  }
  if (speedPills) {
    speedPills.querySelectorAll('.speed-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        ttsRate = parseFloat(btn.dataset.rate);
        localStorage.setItem(STORAGE_KEYS.ttsRate, String(ttsRate));
        updateSpeedUI();
        showToast(`朗讀語速已設為 ${ttsRate}x`);
      });
    });
  }
  updateSpeedUI();

  // Export / Import JSON Backup
  exportDataBtn.addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mastered: [...masteredSet],
      notes: chapterNotes,
      checklist: [...checklistSet],
      wrongBook,
      transDone: [...transDoneSet]
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `korean-wiki-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    closeSettingsDropdown();
    showToast('已匯出本機學習備份 JSON');
  });

  importDataBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(data.mastered)) {
          masteredSet = new Set(data.mastered);
          saveMastered();
        }
        if (data.notes && typeof data.notes === 'object') {
          chapterNotes = data.notes;
          saveNotes();
        }
        if (Array.isArray(data.checklist)) {
          checklistSet = new Set(data.checklist);
          saveChecklist();
        }
        if (Array.isArray(data.wrongBook)) {
          wrongBook = data.wrongBook;
          saveWrongBook();
        }
        if (Array.isArray(data.transDone)) {
          transDoneSet = new Set(data.transDone);
          saveTransDone();
        }
        renderNav();
        renderMain();
        closeSettingsDropdown();
        showToast('學習紀錄、錯題本與筆記已成功還原');
      } catch {
        showToast('檔案格式不正確，請選擇 JSON 備份檔');
      }
      importFileInput.value = '';
    };
    reader.readAsText(file);
  });

  // Legacy helper kept as no-op for compatibility
  function closeSidebar() {
    closeSettingsDropdown();
  }

  // Speech Synthesis (Korean TTS)
  function stopAutoplay() {
    autoplayStopFlag = true;
    activePlayGroup = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    document.querySelectorAll('.dialogue-line.playing').forEach((el) => el.classList.remove('playing'));
    document.querySelectorAll('.play-all-btn.playing').forEach((btn) => {
      btn.classList.remove('playing');
      btn.textContent = '▶ 連續播放';
    });
  }

  window.speakKorean = function (text) {
    if (!('speechSynthesis' in window)) return;
    stopAutoplay();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ko-KR';
    utter.rate = ttsRate;
    window.speechSynthesis.speak(utter);
  };

  function speakKoreanAsync(text) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve();
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ko-KR';
      utter.rate = ttsRate;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  }

  async function playDialogueGroup(groupId, btnEl) {
    if (activePlayGroup === groupId) {
      stopAutoplay();
      return;
    }
    stopAutoplay();
    autoplayStopFlag = false;
    activePlayGroup = groupId;
    btnEl.classList.add('playing');
    btnEl.textContent = '⏹ 停止播放';

    const lineEls = [...document.querySelectorAll(`[data-play-group="${groupId}"]`)];
    for (const el of lineEls) {
      if (autoplayStopFlag) break;
      document.querySelectorAll('.dialogue-line.playing').forEach((x) => x.classList.remove('playing'));
      el.classList.add('playing');
      const kr = el.dataset.kr || '';
      await speakKoreanAsync(kr);
      if (autoplayStopFlag) break;
      await new Promise((r) => setTimeout(r, 950));
    }
    if (!autoplayStopFlag) stopAutoplay();
  }

  // Extract only Korean sentences from AI reply
  function extractKoreanOnly(text) {
    const matches = String(text || '').match(/[\uAC00-\uD7A3][\uAC00-\uD7A30-9\s.,?!~]*/g);
    if (!matches) return '';
    return matches.map((s) => s.trim()).filter(Boolean).join('. ');
  }

  // Speech Recognition (Korean STT)
  const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
  function startKoreanRecognition(onResult, onEnd, onError) {
    if (!SpeechRecognitionAPI) {
      alert('你的瀏覽器目前不支援語音辨識，建議使用 Chrome 或 Edge！');
      if (onEnd) onEnd();
      return null;
    }
    const rec = new SpeechRecognitionAPI();
    rec.lang = 'ko-KR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (onResult) onResult(transcript);
    };
    rec.onerror = (e) => {
      if (onError) onError(e.error);
    };
    rec.onend = () => {
      if (onEnd) onEnd();
    };
    rec.start();
    return rec;
  }

  let chatRec = null;
  chatMicBtn.addEventListener('click', () => {
    if (chatRec) {
      chatRec.stop();
      chatRec = null;
      return;
    }
    chatMicBtn.classList.add('recording');
    chatRec = startKoreanRecognition(
      (txt) => {
        chatInput.value = (chatInput.value ? chatInput.value + ' ' : '') + txt;
        chatInput.focus();
      },
      () => {
        chatMicBtn.classList.remove('recording');
        chatRec = null;
      },
      () => {
        chatMicBtn.classList.remove('recording');
        chatRec = null;
      }
    );
  });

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

  function normalizeKr(str) {
    return String(str || '')
      .replace(/[.,?!\s/()~]/g, '')
      .trim();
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
          stopAutoplay();
          currentView = 'chapter';
          currentChapterId = item.chId;
          currentTab = item.tab;
          vocabView = 'list';
          vocabSearch = item.tab === 'vocab' ? q : '';
          globalSearchResults.classList.remove('open');
          globalSearchInput.value = '';
          renderNav();
          renderMain();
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

  // Dictation Helper
  function nextDictationQuestion(ch, autoSpeak = true) {
    const pool = ch.vocab;
    if (!pool.length) return;
    const item = pool[Math.floor(Math.random() * pool.length)];
    dictationCurrent = item;
    dictationResult = null;

    const distractors = pool
      .filter((v) => v.kr !== item.kr)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    dictationOptions = [item, ...distractors].sort(() => Math.random() - 0.5);
    if (autoSpeak) window.speakKorean(item.kr);
  }

  // Navigation & Progress Sync (Sticky Topbar + Mobile Bottom Nav)
  function switchView(view, opts = {}) {
    stopAutoplay();
    currentView = view;
    if (opts.chapterId) {
      currentChapterId = opts.chapterId;
      vocabSearch = '';
      vocabView = opts.vocabView || 'list';
      flashcardIdx = 0;
      flashcardFlipped = false;
      flashcardSpeechFeedback = '';
      dictationCurrent = null;
    }
    if (opts.tab) currentTab = opts.tab;
    if (opts.examTab) examTab = opts.examTab;
    renderNav();
    renderMain();
    updateChatBadge();
    closeSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderNav() {
    const totalVocab = chapters.reduce((acc, c) => acc + c.vocab.length, 0);
    const totalMastered = chapters.reduce(
      (acc, c) => acc + c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length,
      0
    );
    const pct = totalVocab ? Math.round((totalMastered / totalVocab) * 100) : 0;

    if (totalStats) {
      totalStats.textContent = `${totalMastered}/${totalVocab} (${pct}%)`;
    }
    if (topProgLineFill) {
      topProgLineFill.style.width = `${pct}%`;
    }

    // Active state for desktop topbar & mobile bottom nav
    document.querySelectorAll('.top-nav-btn, .bottom-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === currentView);
    });

    // Due / Wrong-book badge on Exam tab
    const dueCount = wrongBook.length;
    [topExamBadge, bottomExamBadge].forEach((badge) => {
      if (!badge) return;
      if (dueCount > 0) {
        badge.textContent = dueCount > 99 ? '99+' : String(dueCount);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    });
  }

  document.querySelectorAll('.top-nav-btn, .bottom-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
    });
  });

  function getDefaultTargetDateStr() {
    const saved = localStorage.getItem(STORAGE_KEYS.targetDate);
    if (saved) return saved;
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  }

  function renderTodayHub() {
    const totalVocab = chapters.reduce((acc, c) => acc + c.vocab.length, 0);
    const totalMastered = chapters.reduce(
      (acc, c) => acc + c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length,
      0
    );
    const remainingVocab = Math.max(0, totalVocab - totalMastered);
    const overallPct = totalVocab ? Math.round((totalMastered / totalVocab) * 100) : 0;

    // 1. Pace Calculation (扣除 2 天考前緩衝)
    const targetDateStr = getDefaultTargetDateStr();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(targetDateStr + 'T00:00:00');
    const diffDays = Math.max(1, Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24)));
    const effectiveDays = Math.max(1, diffDays - 2);
    const dailySuggested = remainingVocab > 0 ? Math.max(5, Math.ceil(remainingVocab / effectiveDays)) : 0;
    const weeklyTarget = remainingVocab > 0 ? Math.min(totalVocab, Math.max(15, dailySuggested * 7)) : totalVocab;
    const pacePct = weeklyTarget > 0 ? Math.min(100, Math.round((totalMastered / Math.max(1, totalVocab)) * 100)) : 100;

    let paceTone = 'accent';
    let paceMsg = '';
    if (remainingVocab === 0) {
      paceTone = 'green';
      paceMsg = 'L1–L6 單字全部熟練！考前保持每天輕量複習即可';
    } else if (overallPct >= 75) {
      paceTone = 'green';
      paceMsg = `進度穩健，接下來每天只要補 ${dailySuggested} 個單字就能從容上考場`;
    } else if (diffDays <= 5) {
      paceTone = 'warm';
      paceMsg = `距目標還有 ${diffDays} 天，建議優先把錯題本與每天 ${dailySuggested} 個高頻字刷過`;
    } else {
      paceTone = 'accent';
      paceMsg = `距離目標日還有 ${diffDays} 天（預留 2 天緩衝），每天建議掌握 ${dailySuggested} 個新詞，慢慢來`;
    }

    // 2. Today Due Items (最多 3 筆：先錯題本，不足由最弱章節補上未熟練單字)
    const chapterStats = chapters.map((c) => {
      const m = c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length;
      const pct = c.vocab.length ? Math.round((m / c.vocab.length) * 100) : 100;
      const unmastered = c.vocab.filter((v) => !masteredSet.has(vocabKey(c.id, v.kr)));
      return { ch: c, mastered: m, total: c.vocab.length, pct, unmastered };
    });
    const weakestChStat = [...chapterStats].sort((a, b) => a.pct - b.pct)[0] || chapterStats[0];

    const dueItems = [];
    wrongBook.slice(0, 3).forEach((w) => {
      dueItems.push({
        type: 'wrong',
        tag: '錯題',
        tagClass: 'red',
        label: w.prompt ? w.prompt.slice(0, 18) : (w.answer || '錯題待複習'),
        sub: w.lesson || 'L1–L6'
      });
    });
    if (dueItems.length < 3 && weakestChStat) {
      weakestChStat.unmastered.slice(0, 3 - dueItems.length).forEach((v) => {
        dueItems.push({
          type: 'vocab',
          tag: '今日',
          tagClass: 'warm',
          chId: weakestChStat.ch.id,
          label: `${v.kr} · ${v.zh}`,
          sub: weakestChStat.ch.id
        });
      });
    }

    // 3. Smart Next Recommendation
    let primaryRec = null;
    if (wrongBook.length > 0) {
      primaryRec = {
        dot: 'red',
        badge: `錯題本有 ${wrongBook.length} 題待清`,
        title: '先清空錯題本，把容易搞混的文法與單字補牢',
        reason: '複習答錯過的題目投資報酬率最高，清完後再推進新章節。',
        cta: '前往錯題本 →',
        action: 'wrongbook'
      };
    } else if (weakestChStat && weakestChStat.pct < 100) {
      primaryRec = {
        dot: weakestChStat.pct >= 50 ? 'yellow' : 'none',
        badge: `${weakestChStat.ch.id} 目前熟練度 ${weakestChStat.pct}%`,
        title: `練習 ${weakestChStat.ch.id} ${weakestChStat.ch.zhTitle} 單字閃卡`,
        reason: `這課還有 ${weakestChStat.unmastered.length} 個未標記熟練的單字，用閃卡快刷 5 分鐘最有感。`,
        cta: '開始閃卡練習 →',
        action: 'weak-flashcard',
        chId: weakestChStat.ch.id
      };
    } else {
      primaryRec = {
        dot: 'green',
        badge: '單字已全數熟練',
        title: '來一份 L1–L6 期末模擬考驗收實力',
        reason: '你的基礎單字已經很紮實，直接挑戰綜合文法與翻譯模擬卷。',
        cta: '開始模擬考 →',
        action: 'mock'
      };
    }

    const showWelcome = localStorage.getItem(STORAGE_KEYS.welcomeDismissed) !== '1';
    const welcomeHtml = showWelcome
      ? `
        <section class="welcome-card" id="welcomeCard">
          <div class="welcome-head">
            <div>
              <div class="status-pill accent" style="margin-bottom:6px"><span class="m-dot green"></span>免登入・本機自動儲存</div>
              <h2 class="welcome-title">歡迎來到韓文學習筆記（高麗大 1 · L1–L6）</h2>
            </div>
            <button type="button" class="icon-btn" id="dismissWelcomeBtn" aria-label="關閉歡迎卡" title="關閉">✕</button>
          </div>
          <ul class="welcome-points">
            <li><span class="m-dot green"></span>免帳號即開即用，熟練度與筆記全存本機瀏覽器</li>
            <li><span class="m-dot accent" style="background:var(--accent)"></span>雙玻璃主題：日間奶油紙感、夜間深色霧面自動切換</li>
            <li><span class="m-dot yellow"></span>整合 L1–L6 單字閃卡、聽寫、模擬考與年糕老師 AI 陪讀</li>
          </ul>
          <div class="welcome-actions">
            <button type="button" class="btn-accent" id="welcomeStartBtn">開始今天第一個練習</button>
            <button type="button" class="btn-outline" id="welcomeCloseBtn">我知道了</button>
          </div>
        </section>
      `
      : '';

    chapterContainer.innerHTML = `
      <div class="today-grid">
        ${welcomeHtml}

        <!-- 1. 本週配速條 -->
        <section class="pace-card">
          <div class="pace-top">
            <div>
              <div class="pace-eyebrow">
                <span class="m-dot ${paceTone === 'green' ? 'green' : paceTone === 'warm' ? 'yellow' : 'none'}"></span>
                <span>今日學習配速</span>
              </div>
              <h2 class="pace-headline">${escapeHtml(paceMsg)}</h2>
            </div>
            <label class="pace-target-wrap" title="設定目標檢定或期末考日期">
              <span>目標日</span>
              <input type="date" id="targetDateInput" class="pace-date-input" value="${escapeHtml(targetDateStr)}" />
            </label>
          </div>
          <div class="pace-bar-track">
            <div class="pace-bar-fill" style="width:${pacePct}%"></div>
          </div>
          <div class="pace-meta-row">
            <span>總熟練進度 <strong class="num">${totalMastered} / ${totalVocab}</strong> 單字（<span class="num">${overallPct}%</span>）</span>
            <span class="status-pill ${paceTone}">剩餘 ${remainingVocab} 字 · 每日建議 ${dailySuggested} 字</span>
          </div>
        </section>

        <!-- 2. 今日待複習列 -->
        <section class="due-strip">
          <div class="due-strip-left">
            <div class="due-strip-title">
              <span class="m-dot ${wrongBook.length > 0 ? 'red' : 'yellow'}"></span>
              <span>今日優先複習（${wrongBook.length > 0 ? `錯題 ${wrongBook.length} 題` : `未熟練優先`}）</span>
            </div>
            <div class="due-pills">
              ${
                dueItems.length > 0
                  ? dueItems
                      .map(
                        (item) => `
                    <button type="button" class="due-pill-btn" data-due-type="${item.type}" data-due-ch="${item.chId || ''}">
                      <span class="due-pill-tag ${item.tagClass}">${item.tag}</span>
                      <span>${escapeHtml(item.label)}</span>
                    </button>
                  `
                      )
                      .join('')
                  : `<span class="status-pill green"><span class="m-dot green"></span>太棒了，目前沒有待清理的複習項目</span>`
              }
            </div>
          </div>
          <button type="button" class="btn-outline" id="reviewAllDueBtn">
            ${wrongBook.length > 0 ? '全部錯題複習 →' : '前往單字閃卡 →'}
          </button>
        </section>

        <!-- 3. 智慧下一項推薦 -->
        <section class="next-rec-card">
          <div class="next-rec-main">
            <div>
              <div class="status-pill accent" style="margin-bottom:4px">
                <span class="m-dot ${primaryRec.dot}"></span>
                <span>${escapeHtml(primaryRec.badge)}</span>
              </div>
              <h3 class="next-rec-title">${escapeHtml(primaryRec.title)}</h3>
              <p class="next-rec-reason">${escapeHtml(primaryRec.reason)}</p>
            </div>
            <button type="button" class="btn-accent" id="primaryRecBtn">${escapeHtml(primaryRec.cta)}</button>
          </div>
          <div class="alt-rec-label">也可改練</div>
          <div class="alt-rec-grid">
            <button type="button" class="alt-rec-btn" data-alt-action="translation">
              <strong>中翻韓句型特訓</strong>
              <span>已練 ${transDoneSet.size} / ${(examData.translationBank || []).length} 句</span>
            </button>
            <button type="button" class="alt-rec-btn" data-alt-action="mock">
              <strong>綜合模擬考＋10字快測</strong>
              <span>文法選擇・翻譯・L1–L5 單字</span>
            </button>
            <button type="button" class="alt-rec-btn" data-alt-action="cheatsheet">
              <strong>18 個必考語法總表</strong>
              <span>檢核清單 ${checklistSet.size} / ${(examData.checklist || []).length}</span>
            </button>
          </div>
        </section>

        <!-- 4. L1-L6 雙欄扁平章節地圖 -->
        <section id="chapterMapSection">
          <div class="card-header-row" style="margin-bottom:10px">
            <h3 style="font-size:1rem;font-weight:700">L1–L6 章節地圖</h3>
            <span style="font-size:0.8rem;color:var(--muted)">點擊任一課進入課文、文法與單字</span>
          </div>
          <div class="chapter-map-grid">
            ${chapterStats
              .map(({ ch, mastered, total, pct }) => {
                const dotClass = pct >= 80 ? 'green' : pct > 0 ? 'yellow' : 'none';
                return `
                  <button type="button" class="chapter-map-card" data-open-ch="${ch.id}">
                    <div class="cm-top">
                      <span class="cm-id"><span class="m-dot ${dotClass}"></span>${escapeHtml(ch.id)}</span>
                      <span class="num" style="font-size:0.78rem;color:var(--muted)">${mastered}/${total} (${pct}%)</span>
                    </div>
                    <div>
                      <div class="cm-title">${escapeHtml(ch.zhTitle)}</div>
                      <div class="cm-kr">${escapeHtml(ch.krTitle)}</div>
                    </div>
                    <div class="cm-bar"><div class="cm-bar-fill" style="width:${pct}%"></div></div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>
      </div>
    `;

    // Bind Welcome Card
    const dismissWelcome = () => {
      localStorage.setItem(STORAGE_KEYS.welcomeDismissed, '1');
      const card = document.getElementById('welcomeCard');
      if (card) card.remove();
    };
    const dismissBtn = document.getElementById('dismissWelcomeBtn');
    const closeBtn = document.getElementById('welcomeCloseBtn');
    const startBtn = document.getElementById('welcomeStartBtn');
    if (dismissBtn) dismissBtn.addEventListener('click', dismissWelcome);
    if (closeBtn) closeBtn.addEventListener('click', dismissWelcome);
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        dismissWelcome();
        const recBtn = document.getElementById('primaryRecBtn');
        if (recBtn) recBtn.click();
      });
    }

    // Bind Target Date
    const dateInput = document.getElementById('targetDateInput');
    if (dateInput) {
      dateInput.addEventListener('change', () => {
        if (dateInput.value) {
          localStorage.setItem(STORAGE_KEYS.targetDate, dateInput.value);
          renderTodayHub();
          showToast(`目標日期已更新為 ${dateInput.value}`);
        }
      });
    }

    // Bind Due Pills & Review All
    chapterContainer.querySelectorAll('.due-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.dueType === 'wrong') {
          switchView('finalExam', { examTab: 'wrongbook' });
        } else {
          switchView('chapter', { chapterId: btn.dataset.dueCh || currentChapterId, tab: 'vocab', vocabView: 'flashcard' });
        }
      });
    });

    const reviewAllBtn = document.getElementById('reviewAllDueBtn');
    if (reviewAllBtn) {
      reviewAllBtn.addEventListener('click', () => {
        if (wrongBook.length > 0) {
          switchView('finalExam', { examTab: 'wrongbook' });
        } else if (weakestChStat) {
          switchView('chapter', { chapterId: weakestChStat.ch.id, tab: 'vocab', vocabView: 'flashcard' });
        }
      });
    }

    // Bind Primary Recommendation
    const primaryRecBtn = document.getElementById('primaryRecBtn');
    if (primaryRecBtn) {
      primaryRecBtn.addEventListener('click', () => {
        if (primaryRec.action === 'wrongbook') {
          switchView('finalExam', { examTab: 'wrongbook' });
        } else if (primaryRec.action === 'weak-flashcard') {
          flashcardOnlyUnmastered = true;
          switchView('chapter', { chapterId: primaryRec.chId, tab: 'vocab', vocabView: 'flashcard' });
        } else {
          switchView('finalExam', { examTab: 'mock' });
        }
      });
    }

    // Bind Alt Recommendations
    chapterContainer.querySelectorAll('[data-alt-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView('finalExam', { examTab: btn.dataset.altAction });
      });
    });

    // Bind Chapter Map Cards
    chapterContainer.querySelectorAll('[data-open-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView('chapter', { chapterId: btn.dataset.openCh, tab: 'overview' });
      });
    });
  }

  function renderMain() {
    document.body.classList.toggle('view-ebook', currentView === 'ebook');
    if (currentView !== 'ebook') {
      document.body.classList.remove('ebook-fs-open');
    }
    if (currentView === 'today') renderTodayHub();
    else if (currentView === 'finalExam') renderFinalExam();
    else if (currentView === 'ebook') renderEbook();
    else renderChapter();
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

  function getFilteredVocab(ch) {
    const q = vocabSearch.trim().toLowerCase();
    let list = ch.vocab.filter(
      (v) =>
        !q ||
        v.kr.toLowerCase().includes(q) ||
        v.rom.toLowerCase().includes(q) ||
        v.zh.toLowerCase().includes(q)
    );
    if (vocabView === 'flashcard' && flashcardOnlyUnmastered) {
      list = list.filter((v) => !masteredSet.has(vocabKey(ch.id, v.kr)));
    }
    return list;
  }

  function renderChapter() {
    const ch = getCurrentChapter();
    if (!ch) return;

    const masteredInCh = ch.vocab.filter((v) => masteredSet.has(vocabKey(ch.id, v.kr))).length;
    const pct = ch.vocab.length ? Math.round((masteredInCh / ch.vocab.length) * 100) : 0;

    let bodyHtml = '';

    if (currentTab === 'overview') {
      const dialoguesHtml = ch.dialogues
        .map((d, dIdx) => {
          const gid = `dlg-${ch.id}-${dIdx}`;
          return `
        <div class="card">
          <div class="card-header-row">
            <h3>💬 ${escapeHtml(d.title)}</h3>
            <button class="play-all-btn" data-play-trigger="${gid}">▶ 連續播放</button>
          </div>
          ${d.lines
            .map(
              (ln) => `
            <div class="dialogue-line" data-play-group="${gid}" data-kr="${escapeHtml(ln.kr)}">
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
      `;
        })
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
        .map((sec, sIdx) => {
          const gid = `lst-${ch.id}-${sIdx}`;
          return `
        <div class="card">
          <div class="card-header-row">
            <h3>🎧 ${escapeHtml(sec.title)}</h3>
            <button class="play-all-btn" data-play-trigger="${gid}">▶ 連續播放</button>
          </div>
          ${sec.lines
            .map(
              (ln) => `
            <div class="dialogue-line" data-play-group="${gid}" data-kr="${escapeHtml(ln.kr)}">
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
      `;
        })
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
      const filtered = getFilteredVocab(ch);
      let vocabContent = '';

      if (vocabView === 'flashcard') {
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
                    : `<div class="flashcard-hint">點擊卡片或按「空白鍵」查看中文</div>`
                }
              </div>
              <div class="flashcard-controls" style="flex-wrap:wrap;justify-content:center">
                <button class="btn-outline" id="fcPrev">← 上一個</button>
                <button class="btn-outline" id="fcSpeak">🔊 發音 (R)</button>
                <button class="btn-outline" id="fcMicBtn">🎤 唸唸看</button>
                <button class="btn-outline ${isM ? 'active' : ''}" id="fcMasterBtn">${isM ? '⭐ 已熟練 (S)' : '☆ 標記熟練 (S)'}</button>
                <span style="font-size:0.85rem;color:var(--text-muted)">${flashcardIdx + 1} / ${filtered.length}</span>
                <button class="btn-outline" id="fcNext">下一個 →</button>
              </div>
              ${flashcardSpeechFeedback ? `<div class="speech-feedback">${escapeHtml(flashcardSpeechFeedback)}</div>` : ''}
              <div class="shortcut-hint">⌨️ 快捷鍵：空白鍵翻面 · ←/→ 切換 · R 聽發音 · S 標記熟練</div>
            </div>
          `;
        }
      } else if (vocabView === 'dictation') {
        if (!dictationCurrent) nextDictationQuestion(ch, false);
        const cur = dictationCurrent;
        vocabContent = `
          <div class="dictation-box">
            <div class="dictation-mode-row">
              <button class="btn-outline ${dictationType === 'choice' ? 'active' : ''}" data-dtype="choice">🎯 聽音選中文（四選一）</button>
              <button class="btn-outline ${dictationType === 'spell' ? 'active' : ''}" data-dtype="spell">⌨️ 聽音打韓文（拼字）</button>
            </div>
            <button class="btn-primary-sm" id="dictPlayBtn" style="padding:10px 22px;font-size:0.95rem">🔊 播放本題韓文發音</button>
            ${
              dictationType === 'choice'
                ? `
              <div class="quiz-options" style="width:100%;max-width:520px">
                ${dictationOptions
                  .map((opt, idx) => {
                    let cls = 'quiz-opt';
                    if (dictationResult) {
                      if (opt.kr === cur.kr) cls += ' correct';
                      else if (dictationResult.pickedIdx === idx) cls += ' wrong';
                    }
                    return `<button class="${cls}" data-dchoice="${idx}" ${dictationResult ? 'disabled' : ''}>${escapeHtml(opt.zh)}</button>`;
                  })
                  .join('')}
              </div>
            `
                : `
              <form id="dictSpellForm" class="dictation-spell-form">
                <input id="dictSpellInput" type="text" placeholder="請輸入聽到的韓文..." autocomplete="off" ${dictationResult ? 'disabled' : ''} />
                <button type="submit" class="btn-primary-sm" ${dictationResult ? 'disabled' : ''}>送出</button>
              </form>
              <div style="font-size:0.8rem;color:var(--text-muted)">中文提示：${escapeHtml(cur.zh)}</div>
            `
            }
            ${
              dictationResult
                ? `<div class="quiz-explain" style="width:100%;max-width:520px">${escapeHtml(dictationResult.msg)}</div>`
                : ''
            }
            <button class="btn-outline" id="dictNextBtn">下一題 →</button>
          </div>
        `;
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
              vocabView === 'flashcard'
                ? `<button id="unmasteredOnlyBtn" class="btn-outline ${flashcardOnlyUnmastered ? 'active' : ''}">🎯 只考未熟練</button>`
                : ''
            }
            <button class="btn-outline ${vocabView === 'list' ? 'active' : ''}" data-vview="list">📋 列表</button>
            <button class="btn-outline ${vocabView === 'flashcard' ? 'active' : ''}" data-vview="flashcard">🃏 閃卡</button>
            <button class="btn-outline ${vocabView === 'dictation' ? 'active' : ''}" data-vview="dictation">🎧 聽寫測驗</button>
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

    const personalNoteHtml = `
      <div class="card notes-card">
        <div class="card-header-row">
          <h3>📝 本課個人筆記（${escapeHtml(ch.id)}）</h3>
          <span class="notes-status" id="notesStatus">自動儲存於本機</span>
        </div>
        <textarea id="chapterNoteArea" placeholder="在這裡記下上課重點、自己容易搞混的文法或造句練習...">${escapeHtml(chapterNotes[ch.id] || '')}</textarea>
      </div>
    `;

    const chapterSwitcherHtml = `
      <div class="chapter-switcher" aria-label="切換課程章節">
        ${chapters
          .map((c) => {
            const mCount = c.vocab.filter((v) => masteredSet.has(vocabKey(c.id, v.kr))).length;
            const cPct = c.vocab.length ? Math.round((mCount / c.vocab.length) * 100) : 0;
            const dotClass = cPct >= 80 ? 'green' : cPct > 0 ? 'yellow' : 'none';
            return `
              <button type="button" class="ch-pill ${c.id === ch.id ? 'active' : ''}" data-switch-ch="${c.id}">
                <span class="m-dot ${dotClass}" style="${c.id === ch.id ? 'background:#fff' : ''}"></span>
                <span>${escapeHtml(c.id)} ${escapeHtml(c.zhTitle)}</span>
                <span class="ch-pill-pct">${cPct}%</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    chapterContainer.innerHTML = `
      ${chapterSwitcherHtml}
      <section class="chapter-hero">
        <div class="hero-eyebrow">${escapeHtml(ch.id)} · ${escapeHtml(ch.krTitle)}</div>
        <h2>${escapeHtml(ch.zhTitle)}</h2>
        <p class="goal">${escapeHtml(ch.goal)}</p>
        <div class="progress-wrap">
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          <span class="progress-text num">單字熟練度：${masteredInCh} / ${ch.vocab.length} (${pct}%)</span>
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
      ${personalNoteHtml}
    `;

    // Bind chapter switcher strip
    chapterContainer.querySelectorAll('[data-switch-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.switchCh === currentChapterId) return;
        switchView('chapter', { chapterId: btn.dataset.switchCh, tab: currentTab });
      });
    });

    // Bind personal notes
    const noteArea = document.getElementById('chapterNoteArea');
    const notesStatus = document.getElementById('notesStatus');
    if (noteArea) {
      noteArea.addEventListener('input', () => {
        chapterNotes[ch.id] = noteArea.value;
        saveNotes();
        if (notesStatus) notesStatus.textContent = '✅ 已自動儲存';
      });
    }

    // Bind tabs
    chapterContainer.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoplay();
        currentTab = btn.dataset.tab;
        renderChapter();
      });
    });

    // Bind dialogue autoplay triggers
    chapterContainer.querySelectorAll('[data-play-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => playDialogueGroup(btn.dataset.playTrigger, btn));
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
    chapterContainer.querySelectorAll('.quiz-opt[data-qkey]').forEach((btn) => {
      btn.addEventListener('click', () => {
        quizAnswers[btn.dataset.qkey] = parseInt(btn.dataset.oidx, 10);
        renderChapter();
      });
    });

    // Bind vocab view switchers
    chapterContainer.querySelectorAll('[data-vview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vocabView = btn.dataset.vview;
        flashcardIdx = 0;
        flashcardFlipped = false;
        flashcardSpeechFeedback = '';
        if (vocabView === 'dictation') nextDictationQuestion(ch, true);
        renderChapter();
      });
    });

    // Bind vocab search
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

    // Bind flashcard controls
    const unmasteredBtn = document.getElementById('unmasteredOnlyBtn');
    if (unmasteredBtn) {
      unmasteredBtn.addEventListener('click', () => {
        flashcardOnlyUnmastered = !flashcardOnlyUnmastered;
        flashcardIdx = 0;
        flashcardFlipped = false;
        flashcardSpeechFeedback = '';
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

    const fcSpeak = document.getElementById('fcSpeak');
    if (fcSpeak) {
      fcSpeak.addEventListener('click', () => {
        const list = getFilteredVocab(ch);
        if (list[flashcardIdx]) window.speakKorean(list[flashcardIdx].kr);
      });
    }

    const fcMicBtn = document.getElementById('fcMicBtn');
    if (fcMicBtn) {
      fcMicBtn.addEventListener('click', () => {
        const list = getFilteredVocab(ch);
        const item = list[flashcardIdx];
        if (!item) return;
        fcMicBtn.textContent = '🎤 聆聽中...';
        startKoreanRecognition(
          (spoken) => {
            const targetParts = item.kr.split('/').map(normalizeKr);
            const ok = targetParts.some((p) => p && normalizeKr(spoken).includes(p));
            flashcardSpeechFeedback = ok
              ? `🎉 發音很標準！系統辨識到：「${spoken}」`
              : `辨識結果：「${spoken}」（正確為：${item.kr}），再試一次吧！`;
            renderChapter();
          },
          () => {
            const b = document.getElementById('fcMicBtn');
            if (b) b.textContent = '🎤 唸唸看';
          },
          (err) => {
            flashcardSpeechFeedback = `無法辨識語音（${err}），請確認麥克風權限。`;
            renderChapter();
          }
        );
      });
    }

    const fcMasterBtn = document.getElementById('fcMasterBtn');
    if (fcMasterBtn) {
      fcMasterBtn.addEventListener('click', () => {
        const list = getFilteredVocab(ch);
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
        const list = getFilteredVocab(ch);
        flashcardIdx = (flashcardIdx - 1 + list.length) % Math.max(1, list.length);
        flashcardFlipped = false;
        flashcardSpeechFeedback = '';
        renderChapter();
      });
    }
    const fcNext = document.getElementById('fcNext');
    if (fcNext) {
      fcNext.addEventListener('click', () => {
        const list = getFilteredVocab(ch);
        flashcardIdx = (flashcardIdx + 1) % Math.max(1, list.length);
        flashcardFlipped = false;
        flashcardSpeechFeedback = '';
        renderChapter();
      });
    }

    // Bind Dictation controls
    chapterContainer.querySelectorAll('[data-dtype]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dictationType = btn.dataset.dtype;
        nextDictationQuestion(ch, true);
        renderChapter();
      });
    });

    const dictPlayBtn = document.getElementById('dictPlayBtn');
    if (dictPlayBtn && dictationCurrent) {
      dictPlayBtn.addEventListener('click', () => window.speakKorean(dictationCurrent.kr));
    }

    chapterContainer.querySelectorAll('[data-dchoice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.dchoice, 10);
        const picked = dictationOptions[idx];
        const ok = picked.kr === dictationCurrent.kr;
        dictationResult = {
          correct: ok,
          pickedIdx: idx,
          msg: ok
            ? `✅ 答對了！${dictationCurrent.kr}（${dictationCurrent.rom}）＝ ${dictationCurrent.zh}`
            : `❌ 正確答案是：${dictationCurrent.kr}（${dictationCurrent.rom}）＝ ${dictationCurrent.zh}`
        };
        renderChapter();
      });
    });

    const dictSpellForm = document.getElementById('dictSpellForm');
    if (dictSpellForm && dictationCurrent) {
      dictSpellForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = document.getElementById('dictSpellInput')?.value || '';
        const targetParts = dictationCurrent.kr.split('/').map(normalizeKr);
        const ok = targetParts.some((p) => p && normalizeKr(val) === p);
        dictationResult = {
          correct: ok,
          msg: ok
            ? `🎉 拼字完全正確！${dictationCurrent.kr}（${dictationCurrent.zh}）`
            : `❌ 你輸入的是「${val}」，正確拼法是：${dictationCurrent.kr}（${dictationCurrent.rom}）`
        };
        renderChapter();
      });
    }

    const dictNextBtn = document.getElementById('dictNextBtn');
    if (dictNextBtn) {
      dictNextBtn.addEventListener('click', () => {
        nextDictationQuestion(ch, true);
        renderChapter();
      });
    }
  }

  // Keyboard shortcuts for Flashcard mode
  document.addEventListener('keydown', (e) => {
    if (currentView !== 'chapter' || currentTab !== 'vocab' || vocabView !== 'flashcard') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    const ch = getCurrentChapter();
    const list = getFilteredVocab(ch);
    if (!list.length) return;

    if (e.code === 'Space') {
      e.preventDefault();
      flashcardFlipped = !flashcardFlipped;
      renderChapter();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      flashcardIdx = (flashcardIdx + 1) % list.length;
      flashcardFlipped = false;
      flashcardSpeechFeedback = '';
      renderChapter();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      flashcardIdx = (flashcardIdx - 1 + list.length) % list.length;
      flashcardFlipped = false;
      flashcardSpeechFeedback = '';
      renderChapter();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      if (list[flashcardIdx]) window.speakKorean(list[flashcardIdx].kr);
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      const item = list[flashcardIdx];
      if (item) {
        const key = vocabKey(ch.id, item.kr);
        if (masteredSet.has(key)) masteredSet.delete(key);
        else masteredSet.add(key);
        saveMastered();
        renderNav();
        renderChapter();
      }
    }
  });

  // ==================== Final Exam Review Hub ====================
  function shuffleArr(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // 小考 1~5（L1~L5）單字池
  function getL1toL5VocabPool() {
    const pool = [];
    for (const ch of chapters) {
      if (['L1', 'L2', 'L3', 'L4', 'L5'].includes(ch.id)) {
        for (const v of ch.vocab) {
          pool.push({ ...v, lesson: ch.id });
        }
      }
    }
    return pool;
  }

  function checkKrMatch(userVal, targetKr) {
    const u = normalizeKr(userVal);
    if (!u) return false;
    const parts = String(targetKr || '')
      .split('/')
      .map(normalizeKr)
      .filter(Boolean);
    return parts.some((p) => u === p);
  }

  function checkZhMatch(userVal, targetZh) {
    const u = String(userVal || '')
      .replace(/[。，、！!？?\s（）()]/g, '')
      .trim();
    if (!u) return false;
    const parts = String(targetZh || '')
      .split(/[／/、，,；;]+/)
      .map((s) => s.replace(/[。！!？?\s（）()]/g, '').trim())
      .filter(Boolean);
    return parts.some((p) => p === u || (u.length >= 2 && (p.includes(u) || u.includes(p))));
  }

  function generateMockPaper() {
    const grammar = shuffleArr(examData.grammarBank).slice(0, 10);
    const transShuffled = shuffleArr(examData.translationBank);
    const kr2zh = transShuffled.slice(0, 5);
    const zh2kr = transShuffled.slice(5, 10);
    const vocabShuffled = shuffleArr(getL1toL5VocabPool());
    const vocabKr2Zh = vocabShuffled.slice(0, 5);
    const vocabZh2Kr = vocabShuffled.slice(5, 10);

    mockPaper = { grammar, kr2zh, zh2kr, vocabKr2Zh, vocabZh2Kr };
    mockAnswers = { grammar: {}, kr2zh: {}, zh2kr: {}, vocabKr2Zh: {}, vocabZh2Kr: {} };
    mockSelfGrade = { kr2zh: {}, zh2kr: {}, vocabKr2Zh: {} };
    mockHints = {};
    mockSubmitted = false;
  }

  function generateQuickVocabSet() {
    const shuffled = shuffleArr(getL1toL5VocabPool());
    quickVocabSet = {
      kr2zh: shuffled.slice(0, 5),
      zh2kr: shuffled.slice(5, 10)
    };
    quickVocabAns = { kr2zh: {}, zh2kr: {} };
    quickVocabSubmitted = false;
  }

  function askAiWithPrompt(promptText) {
    chatDrawer.classList.add('open');
    sendUserMessage(promptText);
  }

  function getFilteredTransList() {
    let list = examData.translationBank.filter(
      (t) => transLessonFilter === 'ALL' || t.lesson === transLessonFilter
    );
    if (transOnlyUnmastered) {
      list = list.filter((t) => !transDoneSet.has(t.id));
    }
    return list;
  }

  function renderFinalExam() {
    if (!mockPaper) generateMockPaper();
    if (!quickVocabSet) generateQuickVocabSet();

    const chkDone = examData.checklist.filter((c) => checklistSet.has(c.id)).length;
    const chkPct = examData.checklist.length
      ? Math.round((chkDone / examData.checklist.length) * 100)
      : 0;

    let tabBody = '';

    if (examTab === 'cheatsheet') {
      const filteredGrammar = examData.grammarCheatSheet.filter(
        (g) => cheatLessonFilter === 'ALL' || g.lesson === cheatLessonFilter
      );
      tabBody = `
        <div class="card">
          <div class="card-header-row">
            <h3>✅ 期末考複習檢核清單（${chkDone} / ${examData.checklist.length} · ${chkPct}%）</h3>
          </div>
          <div class="mastery-bar-wrap" style="margin-bottom:12px">
            <div class="mastery-bar-fill" style="width:${chkPct}%"></div>
          </div>
          <div class="checklist-list">
            ${examData.checklist
              .map((c) => {
                const checked = checklistSet.has(c.id);
                return `
                  <label class="checklist-item ${checked ? 'checked' : ''}">
                    <input type="checkbox" data-chk="${c.id}" ${checked ? 'checked' : ''} />
                    <span>${escapeHtml(c.label)}</span>
                  </label>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>📌 一頁看懂：第 1–6 課 18 個必考語法總表</h3>
          <div class="filter-pills" style="margin-top:10px">
            ${['ALL', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6']
              .map(
                (l) =>
                  `<button class="filter-pill ${cheatLessonFilter === l ? 'active' : ''}" data-cheat-filter="${l}">${
                    l === 'ALL' ? '全部 (L1–L6)' : l
                  }</button>`
              )
              .join('')}
          </div>
          <div class="cheat-table-wrap">
            <table class="cheat-table">
              <thead>
                <tr>
                  <th>課別</th>
                  <th>語法公式</th>
                  <th>意思與接續要點</th>
                  <th>代表例句 ＆ 必考陷阱</th>
                </tr>
              </thead>
              <tbody>
                ${filteredGrammar
                  .map(
                    (g) => `
                  <tr>
                    <td><span class="lesson-badge">${g.lesson}</span></td>
                    <td><strong>${escapeHtml(g.formula)}</strong></td>
                    <td>
                      <div style="font-weight:600;margin-bottom:3px">${escapeHtml(g.meaning)}</div>
                      <div style="color:var(--text-muted);font-size:0.82rem">${escapeHtml(g.rule)}</div>
                    </td>
                    <td>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span style="font-weight:600">${escapeHtml(g.exampleKr)}</span>
                        <button class="speak-btn" style="width:26px;height:26px;font-size:0.78rem" onclick="speakKorean('${escapeHtml(
                          g.exampleKr
                        ).replace(/'/g, "\\'")}')">🔊</button>
                      </div>
                      <div style="font-size:0.82rem;color:var(--text-muted)">${escapeHtml(g.exampleZh)}</div>
                      <div class="trap-note">⚠️ 陷阱：${escapeHtml(g.trap)}</div>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h3>🔢 必考數字與時間速查卡（黃金口訣：時用固有、分用漢字！）</h3>
          <p class="grammar-summary" style="margin-top:6px">
            固有數詞接量詞（개/병/잔/명/시）前 4 個必變形：<strong>하나→한、둘→두、셋→세、넷→네</strong>；金額 100/1,000/10,000 前<strong>不加 일</strong>。
          </p>
          <div class="cheat-table-wrap">
            <table class="cheat-table">
              <thead>
                <tr>
                  <th>數字範圍</th>
                  <th>固有數詞（點鐘・個・瓶・杯・人）</th>
                  <th>漢字數詞（分鐘・金額・樓層・日期）</th>
                </tr>
              </thead>
              <tbody>
                ${examData.numberCheatSheet
                  .map(
                    (row) => `
                  <tr>
                    <td><strong>${escapeHtml(row.range)}</strong></td>
                    <td>${escapeHtml(row.native)}</td>
                    <td>${escapeHtml(row.sino)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h3>🗺️ 第 1–6 課考點地圖（發音 ＆ 文化）</h3>
          <div class="cheat-table-wrap" style="margin-top:8px">
            <table class="cheat-table">
              <thead>
                <tr>
                  <th>課別</th>
                  <th>主題</th>
                  <th>必考語法公式</th>
                  <th>發音與文化亮點</th>
                </tr>
              </thead>
              <tbody>
                ${examData.examMap
                  .map(
                    (m) => `
                  <tr>
                    <td><span class="lesson-badge">${m.lesson}</span></td>
                    <td><strong>${escapeHtml(m.title)}</strong></td>
                    <td>${escapeHtml(m.grammar)}</td>
                    <td>${escapeHtml(m.pronCulture)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (examTab === 'mock') {
      // Compute score if submitted
      let scoreSummaryHtml = '';
      if (mockSubmitted) {
        const gOk = mockPaper.grammar.filter((q, i) => mockAnswers.grammar[i] === q.ans).length;
        const kr2zhOk = mockPaper.kr2zh.filter((_, i) => mockSelfGrade.kr2zh[i] === true).length;
        const zh2krOk = mockPaper.zh2kr.filter((q, i) => {
          if (mockSelfGrade.zh2kr[i] !== undefined) return mockSelfGrade.zh2kr[i];
          return checkKrMatch(mockAnswers.zh2kr[i], q.kr);
        }).length;
        const vKrOk = mockPaper.vocabKr2Zh.filter((v, i) => {
          if (mockSelfGrade.vocabKr2Zh[i] !== undefined) return mockSelfGrade.vocabKr2Zh[i];
          return checkZhMatch(mockAnswers.vocabKr2Zh[i], v.zh);
        }).length;
        const vZhOk = mockPaper.vocabZh2Kr.filter((v, i) => checkKrMatch(mockAnswers.vocabZh2Kr[i], v.kr)).length;
        const totalOk = gOk + kr2zhOk + zh2krOk + vKrOk + vZhOk;
        const totalQ = 30;
        const pct = Math.round((totalOk / totalQ) * 100);

        scoreSummaryHtml = `
          <div class="score-summary-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
              <div>
                <div style="font-size:0.86rem;color:var(--text-muted);font-weight:600">📊 本回模擬考批改結果（韓翻中與同義詞可於下方微調自評）</div>
                <div class="score-big">${totalOk} / ${totalQ} 題（${pct} 分）</div>
                <div style="font-size:0.86rem;margin-top:4px">
                  文法運用 ${gOk}/10 ｜ 韓翻中 ${kr2zhOk}/5 ｜ 中翻韓 ${zh2krOk}/5 ｜ 單詞(5韓5中) ${vKrOk + vZhOk}/10
                </div>
              </div>
              <button id="askAiWrongMockBtn" class="btn-pink">🍡 請年糕老師講解本次錯題</button>
            </div>
          </div>
        `;
      }

      tabBody = `
        <div class="exam-paper-toolbar">
          <div>
            <strong>📝 高麗大學韓國語 1 期末模擬考卷（完全對齊真實題型）</strong>
            <div style="font-size:0.82rem;color:var(--text-muted)">範圍：課文 L1–L6｜單詞 10 題嚴格取自小考 1–5（L1–L5）</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="regenMockBtn" class="btn-outline">🔄 重新隨機出卷</button>
            <button id="submitMockBtn" class="btn-accent">${mockSubmitted ? '✅ 已批改（更新分數）' : '✅ 交卷批改'}</button>
          </div>
        </div>

        ${scoreSummaryHtml}

        <!-- Part 1: Grammar -->
        <div class="exam-section-title">
          <h3>一、文法運用（共 10 題｜L1–L6）</h3>
          <span class="lesson-badge">選擇正確文法</span>
        </div>
        ${mockPaper.grammar
          .map((q, idx) => {
            const picked = mockAnswers.grammar[idx];
            return `
            <div class="exam-q-card">
              <div class="exam-q-header">
                <span class="lesson-badge">${q.lesson} · ${escapeHtml(q.tag)}</span>
                <span style="font-size:0.8rem;color:var(--text-muted)">第 ${idx + 1} 題</span>
              </div>
              <div class="exam-q-text">${idx + 1}. ${escapeHtml(q.q)}</div>
              <div class="exam-options">
                ${q.options
                  .map((opt, oIdx) => {
                    let cls = '';
                    if (mockSubmitted) {
                      if (oIdx === q.ans) cls = 'correct';
                      else if (picked === oIdx && oIdx !== q.ans) cls = 'wrong';
                    } else if (picked === oIdx) {
                      cls = 'selected';
                    }
                    return `<button class="exam-opt-btn ${cls}" data-mg-q="${idx}" data-mg-opt="${oIdx}">${['A', 'B', 'C', 'D'][oIdx]}. ${escapeHtml(opt)}</button>`;
                  })
                  .join('')}
              </div>
              ${
                mockSubmitted
                  ? `<div class="exam-answer-box ${picked === q.ans ? 'ok' : 'bad'}">
                      <strong>${picked === q.ans ? '✅ 答對！' : `❌ 正解：${['A', 'B', 'C', 'D'][q.ans]}. ${escapeHtml(q.options[q.ans])}`}</strong>
                      <div style="margin-top:4px">💡 ${escapeHtml(q.explain)}</div>
                    </div>`
                  : ''
              }
            </div>
          `;
          })
          .join('')}

        <!-- Part 2: KR -> ZH -->
        <div class="exam-section-title">
          <h3>二、韓翻中（共 5 題｜L1–L6 課文核心句）</h3>
          <span class="lesson-badge">閱讀與語意</span>
        </div>
        ${mockPaper.kr2zh
          .map((q, idx) => {
            const val = mockAnswers.kr2zh[idx] || '';
            const sg = mockSelfGrade.kr2zh[idx];
            return `
            <div class="exam-q-card">
              <div class="exam-q-header">
                <span class="lesson-badge">${q.lesson}</span>
                <button class="speak-btn" onclick="speakKorean('${escapeHtml(q.kr).replace(/'/g, "\\'")}')">🔊</button>
              </div>
              <div class="exam-q-text">${idx + 1}. ${escapeHtml(q.kr)}</div>
              <input class="exam-input" type="text" placeholder="輸入中文翻譯..." value="${escapeHtml(val)}" data-m-kr2zh="${idx}" />
              ${
                mockSubmitted
                  ? `<div class="exam-answer-box ${sg === true ? 'ok' : sg === false ? 'bad' : ''}">
                      <div><strong>參考譯文：</strong>${escapeHtml(q.zh)}</div>
                      <div style="font-size:0.82rem;color:var(--text-muted);margin-top:3px">💡 考點：${escapeHtml(q.hint)}</div>
                      <div class="self-grade-row">
                        <span style="font-size:0.8rem;color:var(--text-muted)">自評：</span>
                        <button class="grade-btn ${sg === true ? 'active-ok' : ''}" data-sg-part="kr2zh" data-sg-idx="${idx}" data-sg-val="1">⭕ 答對</button>
                        <button class="grade-btn ${sg === false ? 'active-bad' : ''}" data-sg-part="kr2zh" data-sg-idx="${idx}" data-sg-val="0">❌ 需複習（進錯題本）</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          `;
          })
          .join('')}

        <!-- Part 3: ZH -> KR -->
        <div class="exam-section-title">
          <h3>三、中翻韓（共 5 題｜L1–L6 課文核心句）</h3>
          <span class="lesson-badge">語序與助詞拼寫</span>
        </div>
        ${mockPaper.zh2kr
          .map((q, idx) => {
            const val = mockAnswers.zh2kr[idx] || '';
            const autoOk = checkKrMatch(val, q.kr);
            const finalOk = mockSelfGrade.zh2kr[idx] !== undefined ? mockSelfGrade.zh2kr[idx] : autoOk;
            return `
            <div class="exam-q-card">
              <div class="exam-q-header">
                <span class="lesson-badge">${q.lesson}</span>
                <button class="btn-outline" style="padding:3px 9px;font-size:0.76rem" data-mhint="${idx}">${
                  mockHints[idx] ? '隱藏提示' : '💡 文法提示'
                }</button>
              </div>
              <div class="exam-q-text">${idx + 1}. ${escapeHtml(q.zh)}</div>
              ${mockHints[idx] ? `<div style="font-size:0.82rem;color:var(--accent);margin-bottom:8px">💡 提示：${escapeHtml(q.hint)}</div>` : ''}
              <input class="exam-input" type="text" placeholder="請輸入韓文句子..." value="${escapeHtml(val)}" data-m-zh2kr="${idx}" />
              ${
                mockSubmitted
                  ? `<div class="exam-answer-box ${finalOk ? 'ok' : 'bad'}">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <strong>${finalOk ? '✅ 正確！' : '❌ 標準韓文：'}</strong>
                        <span>${escapeHtml(q.kr)}</span>
                        <button class="speak-btn" style="width:26px;height:26px;font-size:0.78rem" onclick="speakKorean('${escapeHtml(
                          q.kr
                        ).replace(/'/g, "\\'")}')">🔊</button>
                      </div>
                      <div style="font-size:0.82rem;color:var(--text-muted);margin-top:3px">💡 考點：${escapeHtml(q.hint)}</div>
                      <div class="self-grade-row">
                        <span style="font-size:0.8rem;color:var(--text-muted)">若為可接受寫法可手動改判：</span>
                        <button class="grade-btn ${finalOk ? 'active-ok' : ''}" data-sg-part="zh2kr" data-sg-idx="${idx}" data-sg-val="1">⭕ 算對</button>
                        <button class="grade-btn ${!finalOk ? 'active-bad' : ''}" data-sg-part="zh2kr" data-sg-idx="${idx}" data-sg-val="0">❌ 算錯</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          `;
          })
          .join('')}

        <!-- Part 4: 10 Vocab (5 KR->ZH + 5 ZH->KR from L1-L5) -->
        <div class="exam-section-title">
          <h3>四、單詞測驗（共 10 題：5 題韓翻中 ＋ 5 題中翻韓）</h3>
          <span class="lesson-badge">嚴格取自小考 1–5（L1–L5）</span>
        </div>
        <div class="vocab-exam-grid">
          <div class="exam-q-card">
            <h4 style="margin-bottom:10px">（A）看韓文寫中文（5 題）</h4>
            ${mockPaper.vocabKr2Zh
              .map((v, idx) => {
                const val = mockAnswers.vocabKr2Zh[idx] || '';
                const autoOk = checkZhMatch(val, v.zh);
                const finalOk = mockSelfGrade.vocabKr2Zh[idx] !== undefined ? mockSelfGrade.vocabKr2Zh[idx] : autoOk;
                return `
                <div style="margin-bottom:12px">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
                    <span><strong>${idx + 1}. ${escapeHtml(v.kr)}</strong> <span class="lesson-badge">${v.lesson}</span></span>
                    <button class="speak-btn" style="width:26px;height:26px;font-size:0.78rem" onclick="speakKorean('${escapeHtml(
                      v.kr
                    ).replace(/'/g, "\\'")}')">🔊</button>
                  </div>
                  <input class="exam-input" type="text" placeholder="輸入中文意思..." value="${escapeHtml(val)}" data-m-vkr="${idx}" />
                  ${
                    mockSubmitted
                      ? `<div class="exam-answer-box ${finalOk ? 'ok' : 'bad'}" style="margin-top:4px;padding:7px 10px">
                          <div>${finalOk ? '✅' : '❌'} 正解：<strong>${escapeHtml(v.zh)}</strong>（${escapeHtml(v.rom)}）</div>
                          <div class="self-grade-row" style="margin-top:5px">
                            <button class="grade-btn ${finalOk ? 'active-ok' : ''}" data-sg-part="vocabKr2Zh" data-sg-idx="${idx}" data-sg-val="1">⭕ 算對</button>
                            <button class="grade-btn ${!finalOk ? 'active-bad' : ''}" data-sg-part="vocabKr2Zh" data-sg-idx="${idx}" data-sg-val="0">❌ 算錯</button>
                          </div>
                        </div>`
                      : ''
                  }
                </div>
              `;
              })
              .join('')}
          </div>

          <div class="exam-q-card">
            <h4 style="margin-bottom:10px">（B）看中文寫韓文（5 題）</h4>
            ${mockPaper.vocabZh2Kr
              .map((v, idx) => {
                const val = mockAnswers.vocabZh2Kr[idx] || '';
                const ok = checkKrMatch(val, v.kr);
                return `
                <div style="margin-bottom:12px">
                  <div style="margin-bottom:4px">
                    <strong>${idx + 6}. ${escapeHtml(v.zh)}</strong> <span class="lesson-badge">${v.lesson}</span>
                  </div>
                  <input class="exam-input" type="text" placeholder="輸入韓文拼寫..." value="${escapeHtml(val)}" data-m-vzh="${idx}" />
                  ${
                    mockSubmitted
                      ? `<div class="exam-answer-box ${ok ? 'ok' : 'bad'}" style="margin-top:4px;padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:6px">
                          <span>${ok ? '✅' : '❌'} 正解：<strong>${escapeHtml(v.kr)}</strong>（${escapeHtml(v.rom)}）</span>
                          <button class="speak-btn" style="width:26px;height:26px;font-size:0.78rem" onclick="speakKorean('${escapeHtml(
                            v.kr
                          ).replace(/'/g, "\\'")}')">🔊</button>
                        </div>`
                      : ''
                  }
                </div>
              `;
              })
              .join('')}
          </div>
        </div>

        <div style="text-align:center;margin:20px 0">
          <button id="submitMockBtnBottom" class="btn-accent" style="padding:12px 28px;font-size:1rem">
            ${mockSubmitted ? '✅ 重新計算成績' : '✅ 交卷批改並將錯題加入錯題本'}
          </button>
        </div>
      `;
    } else if (examTab === 'translation') {
      const list = getFilteredTransList();
      if (transIdx >= list.length) transIdx = 0;
      const cur = list[transIdx];
      const doneCount = examData.translationBank.filter((t) => transDoneSet.has(t.id)).length;

      let drillCardHtml = '';
      if (!cur) {
        drillCardHtml = `
          <div class="trans-drill-card" style="text-align:center;padding:34px">
            <h3>🎉 這個篩選範圍的句子全部熟練了！</h3>
            <p style="color:var(--text-muted);margin-top:6px">可以取消「只練未熟練」或切換其他課別繼續刷題。</p>
          </div>
        `;
      } else {
        const isDone = transDoneSet.has(cur.id);
        const promptText = transMode === 'zh2kr' ? cur.zh : cur.kr;
        const answerText = transMode === 'zh2kr' ? cur.kr : cur.zh;
        const matchOk = transMode === 'zh2kr' ? checkKrMatch(transUserInput, cur.kr) : checkZhMatch(transUserInput, cur.zh);

        drillCardHtml = `
          <div class="trans-drill-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div style="display:flex;align-items:center;gap:8px">
                <span class="lesson-badge">${cur.lesson}</span>
                <span style="font-size:0.84rem;color:var(--text-muted)">第 ${transIdx + 1} / ${list.length} 題（總熟練 ${doneCount}/${examData.translationBank.length}）</span>
              </div>
              <div style="display:flex;gap:6px">
                ${transMode === 'kr2zh' ? `<button class="speak-btn" onclick="speakKorean('${escapeHtml(cur.kr).replace(/'/g, "\\'")}')">🔊</button>` : ''}
                <button id="transStarBtn" class="btn-outline ${isDone ? 'active' : ''}">${isDone ? '⭐ 已熟練' : '☆ 標記熟練'}</button>
                <button id="transAddWrongBtn" class="btn-outline">📕 加入錯題本</button>
              </div>
            </div>

            <div class="trans-prompt-big">${escapeHtml(promptText)}</div>

            <input id="transInput" class="exam-input" type="text" placeholder="${
              transMode === 'zh2kr' ? '試著打出韓文句子（或心裡默唸後直接看答案）...' : '試著輸入中文翻譯（或心裡默唸後直接看答案）...'
            }" value="${escapeHtml(transUserInput)}" />

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">
              <button id="transHintBtn" class="btn-outline">${transShowHint ? '隱藏提示' : '💡 文法提示'}</button>
              <button id="transRevealBtn" class="btn-accent">${transShowAns ? '隱藏答案' : '👁️ 核對標準答案'}</button>
              <button id="transPrevBtn" class="btn-outline">← 上一題</button>
              <button id="transNextBtn" class="btn-outline">下一題 →</button>
              <button id="transRandBtn" class="btn-outline">🔀 隨機一題</button>
            </div>

            ${
              transShowHint
                ? `<div class="exam-answer-box" style="margin-top:12px">💡 <strong>文法／句型提示：</strong>${escapeHtml(cur.hint)}</div>`
                : ''
            }

            ${
              transShowAns
                ? `<div class="exam-answer-box ${transUserInput.trim() ? (matchOk ? 'ok' : 'bad') : ''}" style="margin-top:12px">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                      <strong>${transUserInput.trim() ? (matchOk ? '🎉 核對正確！' : '📌 標準答案：') : '✅ 標準答案：'}</strong>
                      <span style="font-size:1.05rem;font-weight:700">${escapeHtml(answerText)}</span>
                      <button class="speak-btn" style="width:28px;height:28px;font-size:0.82rem" onclick="speakKorean('${escapeHtml(
                        cur.kr
                      ).replace(/'/g, "\\'")}')">🔊</button>
                    </div>
                    <div style="font-size:0.84rem;color:var(--text-muted)">💡 考點提示：${escapeHtml(cur.hint)}</div>
                  </div>`
                : ''
            }
          </div>
        `;
      }

      tabBody = `
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div class="filter-pills" style="margin-bottom:0">
              <button class="filter-pill ${transMode === 'zh2kr' ? 'active' : ''}" data-tmode="zh2kr">🇹🇼→🇰🇷 中翻韓特訓</button>
              <button class="filter-pill ${transMode === 'kr2zh' ? 'active' : ''}" data-tmode="kr2zh">🇰🇷→🇹🇼 韓翻中特訓</button>
            </div>
            <label style="font-size:0.84rem;display:flex;align-items:center;gap:6px;cursor:pointer">
              <input id="transUnmasteredChk" type="checkbox" ${transOnlyUnmastered ? 'checked' : ''} />
              🎯 只練未熟練
            </label>
          </div>
          <div class="filter-pills" style="margin-bottom:0">
            ${['ALL', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6']
              .map(
                (l) =>
                  `<button class="filter-pill ${transLessonFilter === l ? 'active' : ''}" data-tfilter="${l}">${
                    l === 'ALL' ? '全部 (42句)' : l
                  }</button>`
              )
              .join('')}
          </div>
        </div>
        ${drillCardHtml}
      `;
    } else if (examTab === 'wrongbook') {
      const qvKrOk = quickVocabSubmitted
        ? quickVocabSet.kr2zh.filter((v, i) => checkZhMatch(quickVocabAns.kr2zh[i], v.zh)).length
        : 0;
      const qvZhOk = quickVocabSubmitted
        ? quickVocabSet.zh2kr.filter((v, i) => checkKrMatch(quickVocabAns.zh2kr[i], v.kr)).length
        : 0;

      const filteredWrongs = wrongBook.filter((w) => wrongBookFilter === 'ALL' || w.type === wrongBookFilter);

      tabBody = `
        <!-- Quick L1-L5 10-word drill -->
        <div class="card">
          <div class="card-header-row">
            <h3>⚡ 小考 1–5（L1–L5）必考 10 單詞快刷（5 韓翻中 ＋ 5 中翻韓）</h3>
            <div style="display:flex;gap:6px">
              <button id="regenQuickVocabBtn" class="btn-outline">🔄 換一組 10 題</button>
              <button id="submitQuickVocabBtn" class="btn-accent">✅ 批改這 10 題</button>
            </div>
          </div>
          ${
            quickVocabSubmitted
              ? `<div class="exam-answer-box ${qvKrOk + qvZhOk >= 8 ? 'ok' : 'bad'}" style="margin-bottom:12px">
                  <strong>本次單詞快刷得分：${qvKrOk + qvZhOk} / 10</strong>（韓翻中 ${qvKrOk}/5，中翻韓 ${qvZhOk}/5；答錯的已自動收入下方錯題本！）
                </div>`
              : ''
          }
          <div class="vocab-exam-grid">
            <div>
              <h4 style="margin-bottom:8px;font-size:0.92rem">🇰🇷→🇹🇼 看韓文寫中文（5 題）</h4>
              ${quickVocabSet.kr2zh
                .map((v, i) => {
                  const val = quickVocabAns.kr2zh[i] || '';
                  const ok = checkZhMatch(val, v.zh);
                  return `
                  <div style="margin-bottom:9px">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px">
                      <span><strong>${i + 1}. ${escapeHtml(v.kr)}</strong> <span class="lesson-badge">${v.lesson}</span></span>
                      <button class="speak-btn" style="width:24px;height:24px;font-size:0.75rem" onclick="speakKorean('${escapeHtml(
                        v.kr
                      ).replace(/'/g, "\\'")}')">🔊</button>
                    </div>
                    <input class="exam-input" style="margin-bottom:3px;padding:7px 10px" type="text" placeholder="輸入中文..." value="${escapeHtml(val)}" data-qv-kr="${i}" />
                    ${
                      quickVocabSubmitted
                        ? `<div style="font-size:0.8rem;color:${ok ? '#16a34a' : '#dc2626'}">${ok ? '✅' : '❌'} ${escapeHtml(v.zh)}（${escapeHtml(v.rom)}）</div>`
                        : ''
                    }
                  </div>
                `;
                })
                .join('')}
            </div>
            <div>
              <h4 style="margin-bottom:8px;font-size:0.92rem">🇹🇼→🇰🇷 看中文寫韓文（5 題）</h4>
              ${quickVocabSet.zh2kr
                .map((v, i) => {
                  const val = quickVocabAns.zh2kr[i] || '';
                  const ok = checkKrMatch(val, v.kr);
                  return `
                  <div style="margin-bottom:9px">
                    <div style="margin-bottom:3px"><strong>${i + 6}. ${escapeHtml(v.zh)}</strong> <span class="lesson-badge">${v.lesson}</span></div>
                    <input class="exam-input" style="margin-bottom:3px;padding:7px 10px" type="text" placeholder="輸入韓文..." value="${escapeHtml(val)}" data-qv-zh="${i}" />
                    ${
                      quickVocabSubmitted
                        ? `<div style="font-size:0.8rem;color:${ok ? '#16a34a' : '#dc2626'}">${ok ? '✅' : '❌'} ${escapeHtml(v.kr)}（${escapeHtml(v.rom)}）</div>`
                        : ''
                    }
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>

        <!-- Wrong Book -->
        <div class="card">
          <div class="card-header-row">
            <h3>📕 我的期末錯題本（共 ${wrongBook.length} 題）</h3>
            ${wrongBook.length ? `<button id="clearWrongBookBtn" class="btn-outline">🗑️ 清空錯題本</button>` : ''}
          </div>
          <div class="filter-pills" style="margin-top:8px">
            ${[
              ['ALL', '全部'],
              ['grammar', '文法運用'],
              ['translation', '韓中翻譯'],
              ['vocab', '小考單詞']
            ]
              .map(
                ([k, lbl]) =>
                  `<button class="filter-pill ${wrongBookFilter === k ? 'active' : ''}" data-wb-filter="${k}">${lbl}</button>`
              )
              .join('')}
          </div>
          ${
            filteredWrongs.length === 0
              ? `<p style="color:var(--text-muted);font-size:0.9rem;padding:12px 0">目前沒有錯題！寫完「期末模擬考卷」或「單詞快刷」後，答錯的題目會自動集中到這裡方便考前衝刺。</p>`
              : filteredWrongs
                  .map(
                    (w) => `
                  <div class="wrong-book-item">
                    <div class="wrong-book-header">
                      <div>
                        <span class="lesson-badge">${escapeHtml(w.lesson || 'L1-6')}</span>
                        <span style="font-size:0.78rem;color:var(--text-muted);margin-left:6px">${
                          w.type === 'grammar' ? '文法運用' : w.type === 'translation' ? '韓中翻譯' : '小考單詞'
                        }</span>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn-outline" style="padding:3px 9px;font-size:0.76rem" data-wb-ask="${escapeHtml(w.id)}">🍡 問年糕老師</button>
                        <button class="btn-outline" style="padding:3px 9px;font-size:0.76rem" data-wb-del="${escapeHtml(w.id)}">✅ 已訂正</button>
                      </div>
                    </div>
                    <div style="font-weight:600;margin-bottom:4px">題目：${escapeHtml(w.prompt)}</div>
                    <div style="color:var(--accent);font-weight:600;font-size:0.9rem">正解：${escapeHtml(w.answer)}</div>
                    ${w.explain ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-top:3px">💡 ${escapeHtml(w.explain)}</div>` : ''}
                  </div>
                `
                  )
                  .join('')
          }
        </div>
      `;
    }

    chapterContainer.innerHTML = `
      <div class="exam-hero">
        <h2>🎯 高麗大學韓國語 1 · 期末考衝刺專區（第 1–6 課）</h2>
        <p class="exam-hero-sub">依據期末考四大題型與精華講義量身打造：考前速查、真實模擬卷、雙向翻譯特訓、小考 1–5 單詞快刷與錯題本。</p>
        <div class="exam-scope-grid">
          <div class="scope-pill-card">
            <div class="scope-num">Part 1</div>
            <div class="scope-title">📌 文法運用</div>
            <div class="scope-desc">L1–L6 共 18 個必考公式與陷阱</div>
          </div>
          <div class="scope-pill-card">
            <div class="scope-num">Part 2</div>
            <div class="scope-title">🇰🇷→🇹🇼 韓翻中</div>
            <div class="scope-desc">課文 1–6 核心對話與短文</div>
          </div>
          <div class="scope-pill-card">
            <div class="scope-num">Part 3</div>
            <div class="scope-title">🇹🇼→🇰🇷 中翻韓</div>
            <div class="scope-desc">SOV 語序、助詞與時態實戰</div>
          </div>
          <div class="scope-pill-card">
            <div class="scope-num">Part 4</div>
            <div class="scope-title">📝 10 單詞測驗</div>
            <div class="scope-desc">5 中文＋5 韓文（取自小考 1–5）</div>
          </div>
        </div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${examTab === 'cheatsheet' ? 'active' : ''}" data-etab="cheatsheet">📋 考前速查總表</button>
        <button class="tab-btn ${examTab === 'mock' ? 'active' : ''}" data-etab="mock">📝 期末模擬考卷</button>
        <button class="tab-btn ${examTab === 'translation' ? 'active' : ''}" data-etab="translation">🔄 韓翻中 / 中翻韓特訓</button>
        <button class="tab-btn ${examTab === 'wrongbook' ? 'active' : ''}" data-etab="wrongbook">📕 錯題本＆小考 1–5 單詞 (${wrongBook.length})</button>
      </div>

      ${tabBody}
    `;

    // Bind Exam Tabs
    chapterContainer.querySelectorAll('[data-etab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoplay();
        examTab = btn.dataset.etab;
        renderFinalExam();
      });
    });

    // Bind Cheat Sheet events
    chapterContainer.querySelectorAll('[data-chk]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.chk;
        if (cb.checked) checklistSet.add(id);
        else checklistSet.delete(id);
        saveChecklist();
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-cheat-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cheatLessonFilter = btn.dataset.cheatFilter;
        renderFinalExam();
      });
    });

    // Bind Mock Exam events
    const regenMockBtn = document.getElementById('regenMockBtn');
    if (regenMockBtn) {
      regenMockBtn.addEventListener('click', () => {
        generateMockPaper();
        renderFinalExam();
      });
    }

    function submitMockExam() {
      mockSubmitted = true;
      // Auto-record wrong items into wrongBook
      mockPaper.grammar.forEach((q, idx) => {
        if (mockAnswers.grammar[idx] !== q.ans) {
          addToWrongBook({
            id: q.id,
            type: 'grammar',
            lesson: q.lesson,
            prompt: q.q,
            answer: q.options[q.ans],
            explain: q.explain
          });
        }
      });
      mockPaper.zh2kr.forEach((q, idx) => {
        const ok = mockSelfGrade.zh2kr[idx] !== undefined ? mockSelfGrade.zh2kr[idx] : checkKrMatch(mockAnswers.zh2kr[idx], q.kr);
        if (!ok) {
          addToWrongBook({
            id: `zh2kr-${q.id}`,
            type: 'translation',
            lesson: q.lesson,
            prompt: `【中翻韓】${q.zh}`,
            answer: q.kr,
            explain: q.hint
          });
        }
      });
      mockPaper.vocabKr2Zh.forEach((v, idx) => {
        const ok = mockSelfGrade.vocabKr2Zh[idx] !== undefined ? mockSelfGrade.vocabKr2Zh[idx] : checkZhMatch(mockAnswers.vocabKr2Zh[idx], v.zh);
        if (!ok) {
          addToWrongBook({
            id: `vkr-${v.lesson}-${v.kr}`,
            type: 'vocab',
            lesson: v.lesson,
            prompt: `【韓翻中單詞】${v.kr}`,
            answer: `${v.zh}（${v.rom}）`,
            explain: `小考 ${v.lesson} 必背單字`
          });
        }
      });
      mockPaper.vocabZh2Kr.forEach((v, idx) => {
        if (!checkKrMatch(mockAnswers.vocabZh2Kr[idx], v.kr)) {
          addToWrongBook({
            id: `vzh-${v.lesson}-${v.kr}`,
            type: 'vocab',
            lesson: v.lesson,
            prompt: `【中翻韓單詞】${v.zh}`,
            answer: `${v.kr}（${v.rom}）`,
            explain: `小考 ${v.lesson} 必背單字`
          });
        }
      });
      renderFinalExam();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const submitMockBtn = document.getElementById('submitMockBtn');
    const submitMockBtnBottom = document.getElementById('submitMockBtnBottom');
    if (submitMockBtn) submitMockBtn.addEventListener('click', submitMockExam);
    if (submitMockBtnBottom) submitMockBtnBottom.addEventListener('click', submitMockExam);

    chapterContainer.querySelectorAll('[data-mg-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mockAnswers.grammar[parseInt(btn.dataset.mgQ, 10)] = parseInt(btn.dataset.mgOpt, 10);
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-m-kr2zh]').forEach((inp) => {
      inp.addEventListener('input', () => {
        mockAnswers.kr2zh[parseInt(inp.dataset.mKr2zh, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-m-zh2kr]').forEach((inp) => {
      inp.addEventListener('input', () => {
        mockAnswers.zh2kr[parseInt(inp.dataset.mZh2kr, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-m-vkr]').forEach((inp) => {
      inp.addEventListener('input', () => {
        mockAnswers.vocabKr2Zh[parseInt(inp.dataset.mVkr, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-m-vzh]').forEach((inp) => {
      inp.addEventListener('input', () => {
        mockAnswers.vocabZh2Kr[parseInt(inp.dataset.mVzh, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-mhint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.mhint, 10);
        mockHints[idx] = !mockHints[idx];
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-sg-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const part = btn.dataset.sgPart;
        const idx = parseInt(btn.dataset.sgIdx, 10);
        const val = btn.dataset.sgVal === '1';
        mockSelfGrade[part][idx] = val;
        if (!val && part === 'kr2zh') {
          const q = mockPaper.kr2zh[idx];
          addToWrongBook({
            id: `kr2zh-${q.id}`,
            type: 'translation',
            lesson: q.lesson,
            prompt: `【韓翻中】${q.kr}`,
            answer: q.zh,
            explain: q.hint
          });
        }
        renderFinalExam();
      });
    });

    const askAiWrongMockBtn = document.getElementById('askAiWrongMockBtn');
    if (askAiWrongMockBtn) {
      askAiWrongMockBtn.addEventListener('click', () => {
        const wrongs = [];
        mockPaper.grammar.forEach((q, i) => {
          if (mockAnswers.grammar[i] !== q.ans) wrongs.push(`文法：${q.q}（正解：${q.options[q.ans]}）`);
        });
        mockPaper.zh2kr.forEach((q, i) => {
          const ok = mockSelfGrade.zh2kr[i] !== undefined ? mockSelfGrade.zh2kr[i] : checkKrMatch(mockAnswers.zh2kr[i], q.kr);
          if (!ok) wrongs.push(`中翻韓：「${q.zh}」→ 正解「${q.kr}」（我寫：${mockAnswers.zh2kr[i] || '空白'}）`);
        });
        if (!wrongs.length) {
          askAiWithPrompt('我剛剛期末模擬考文法跟中翻韓都全對了！請給我 2 題高難度 L1~L6 陷阱中翻韓挑戰題！');
        } else {
          askAiWithPrompt(
            `年糕老師，這是我剛剛期末模擬考答錯的題目，請幫我逐題用超好懂的方式講解考點與記憶口訣：\n${wrongs.slice(0, 6).join('\n')}`
          );
        }
      });
    }

    // Bind Translation Drill events
    chapterContainer.querySelectorAll('[data-tmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        transMode = btn.dataset.tmode;
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-tfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        transLessonFilter = btn.dataset.tfilter;
        transIdx = 0;
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    });
    const transUnmasteredChk = document.getElementById('transUnmasteredChk');
    if (transUnmasteredChk) {
      transUnmasteredChk.addEventListener('change', () => {
        transOnlyUnmastered = transUnmasteredChk.checked;
        transIdx = 0;
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    }
    const transInput = document.getElementById('transInput');
    if (transInput) {
      transInput.addEventListener('input', () => {
        transUserInput = transInput.value;
      });
    }
    const transHintBtn = document.getElementById('transHintBtn');
    if (transHintBtn) {
      transHintBtn.addEventListener('click', () => {
        transShowHint = !transShowHint;
        renderFinalExam();
      });
    }
    const transRevealBtn = document.getElementById('transRevealBtn');
    if (transRevealBtn) {
      transRevealBtn.addEventListener('click', () => {
        transShowAns = !transShowAns;
        renderFinalExam();
      });
    }
    const transPrevBtn = document.getElementById('transPrevBtn');
    if (transPrevBtn) {
      transPrevBtn.addEventListener('click', () => {
        const list = getFilteredTransList();
        transIdx = (transIdx - 1 + list.length) % Math.max(1, list.length);
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    }
    const transNextBtn = document.getElementById('transNextBtn');
    if (transNextBtn) {
      transNextBtn.addEventListener('click', () => {
        const list = getFilteredTransList();
        transIdx = (transIdx + 1) % Math.max(1, list.length);
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    }
    const transRandBtn = document.getElementById('transRandBtn');
    if (transRandBtn) {
      transRandBtn.addEventListener('click', () => {
        const list = getFilteredTransList();
        transIdx = Math.floor(Math.random() * Math.max(1, list.length));
        transShowHint = false;
        transShowAns = false;
        transUserInput = '';
        renderFinalExam();
      });
    }
    const transStarBtn = document.getElementById('transStarBtn');
    if (transStarBtn) {
      transStarBtn.addEventListener('click', () => {
        const list = getFilteredTransList();
        const cur = list[transIdx];
        if (cur) {
          if (transDoneSet.has(cur.id)) transDoneSet.delete(cur.id);
          else transDoneSet.add(cur.id);
          saveTransDone();
          renderFinalExam();
        }
      });
    }
    const transAddWrongBtn = document.getElementById('transAddWrongBtn');
    if (transAddWrongBtn) {
      transAddWrongBtn.addEventListener('click', () => {
        const list = getFilteredTransList();
        const cur = list[transIdx];
        if (cur) {
          addToWrongBook({
            id: `${transMode}-${cur.id}`,
            type: 'translation',
            lesson: cur.lesson,
            prompt: transMode === 'zh2kr' ? `【中翻韓】${cur.zh}` : `【韓翻中】${cur.kr}`,
            answer: transMode === 'zh2kr' ? cur.kr : cur.zh,
            explain: cur.hint
          });
          renderFinalExam();
        }
      });
    }

    // Bind Quick Vocab & Wrong Book events
    const regenQuickVocabBtn = document.getElementById('regenQuickVocabBtn');
    if (regenQuickVocabBtn) {
      regenQuickVocabBtn.addEventListener('click', () => {
        generateQuickVocabSet();
        renderFinalExam();
      });
    }
    const submitQuickVocabBtn = document.getElementById('submitQuickVocabBtn');
    if (submitQuickVocabBtn) {
      submitQuickVocabBtn.addEventListener('click', () => {
        quickVocabSubmitted = true;
        quickVocabSet.kr2zh.forEach((v, i) => {
          if (!checkZhMatch(quickVocabAns.kr2zh[i], v.zh)) {
            addToWrongBook({
              id: `vkr-${v.lesson}-${v.kr}`,
              type: 'vocab',
              lesson: v.lesson,
              prompt: `【韓翻中單詞】${v.kr}`,
              answer: `${v.zh}（${v.rom}）`,
              explain: `小考 ${v.lesson} 必背單字`
            });
          }
        });
        quickVocabSet.zh2kr.forEach((v, i) => {
          if (!checkKrMatch(quickVocabAns.zh2kr[i], v.kr)) {
            addToWrongBook({
              id: `vzh-${v.lesson}-${v.kr}`,
              type: 'vocab',
              lesson: v.lesson,
              prompt: `【中翻韓單詞】${v.zh}`,
              answer: `${v.kr}（${v.rom}）`,
              explain: `小考 ${v.lesson} 必背單字`
            });
          }
        });
        renderFinalExam();
      });
    }
    chapterContainer.querySelectorAll('[data-qv-kr]').forEach((inp) => {
      inp.addEventListener('input', () => {
        quickVocabAns.kr2zh[parseInt(inp.dataset.qvKr, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-qv-zh]').forEach((inp) => {
      inp.addEventListener('input', () => {
        quickVocabAns.zh2kr[parseInt(inp.dataset.qvZh, 10)] = inp.value;
      });
    });
    chapterContainer.querySelectorAll('[data-wb-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wrongBookFilter = btn.dataset.wbFilter;
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-wb-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        removeFromWrongBook(btn.dataset.wbDel);
        renderFinalExam();
      });
    });
    chapterContainer.querySelectorAll('[data-wb-ask]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = wrongBook.find((w) => w.id === btn.dataset.wbAsk);
        if (item) {
          askAiWithPrompt(
            `年糕老師，請幫我詳細講解這道期末錯題，並給我 1 個類似例句練習：\n題目：${item.prompt}\n正解：${item.answer}`
          );
        }
      });
    });
    const clearWrongBookBtn = document.getElementById('clearWrongBookBtn');
    if (clearWrongBookBtn) {
      clearWrongBookBtn.addEventListener('click', () => {
        if (confirm('確定要清空全部錯題本嗎？')) {
          wrongBook = [];
          saveWrongBook();
          renderFinalExam();
        }
      });
    }
  }

  // ==================== Realistic Physical Book Reader (PDF.js) ====================
  const EBOOK_STORE = {
    progress: 'kr_wiki_ebook_progress_v1',
    bookmarks: 'kr_wiki_ebook_bookmarks_v1',
    paper: 'kr_wiki_ebook_paper_v1',
    sound: 'kr_wiki_ebook_sound_v1'
  };
  let ebookProgressMap = JSON.parse(localStorage.getItem(EBOOK_STORE.progress) || '{}');
  let ebookBookmarksMap = JSON.parse(localStorage.getItem(EBOOK_STORE.bookmarks) || '{}');
  let ebookPaperMode = localStorage.getItem(EBOOK_STORE.paper) || 'paper'; // 'paper' | 'warm' | 'night'
  let ebookFlipSound = localStorage.getItem(EBOOK_STORE.sound) !== '0';
  let ebookSpreadMode = window.innerWidth >= 900 ? 'spread' : 'single'; // 'spread' | 'single'
  let ebookZoom = 1.0;
  let ebookPanX = 0;
  let ebookPanY = 0;
  let ebookBasePageWidth = 0;
  let ebookRenderedZoom = 1.0;
  let ebookCurrentDoc = null;
  let ebookCurrentLeftPage = 1;
  let ebookCurrentRightPage = null;
  let ebookHiResTimer = null;
  let ebookResizeTimer = null;
  let ebookSuppressClickUntil = 0;
  let ebookFullscreen = false;
  let ebookTotalPages = 1;
  let ebookLastFlipDir = ''; // 'next' | 'prev' | ''
  const pdfDocCache = {};
  let ebookRenderToken = 0;

  const EBOOK_MIN_ZOOM = 0.5;
  const EBOOK_MAX_ZOOM = 4.0;

  function applyBookTransform() {
    const panLayer = document.getElementById('bookPanLayer');
    if (panLayer) {
      panLayer.style.transform = `translate3d(${ebookPanX.toFixed(1)}px, ${ebookPanY.toFixed(1)}px, 0) scale(${ebookZoom.toFixed(4)})`;
    }
    const zoomLabel = document.getElementById('bookZoomResetBtn');
    if (zoomLabel) {
      zoomLabel.textContent = `${Math.round(ebookZoom * 100)}%`;
    }
  }

  function scheduleHiResRedraw() {
    if (ebookHiResTimer) clearTimeout(ebookHiResTimer);
    ebookHiResTimer = setTimeout(async () => {
      if (currentView !== 'ebook' || !ebookCurrentDoc || !ebookBasePageWidth) return;
      const targetQ = Math.min(Math.max(1, ebookZoom), 2.5);
      if (Math.abs(targetQ - ebookRenderedZoom) < 0.25) return;
      const token = ebookRenderToken;
      const leftCanvas = document.getElementById('bookCanvasLeft');
      const rightCanvas = document.getElementById('bookCanvasRight');
      try {
        if (leftCanvas) {
          await renderPdfPageToCanvas(ebookCurrentDoc, ebookCurrentLeftPage, leftCanvas, ebookBasePageWidth, targetQ);
        }
        if (token !== ebookRenderToken) return;
        if (rightCanvas && ebookCurrentRightPage) {
          await renderPdfPageToCanvas(ebookCurrentDoc, ebookCurrentRightPage, rightCanvas, ebookBasePageWidth, targetQ);
        }
        if (token === ebookRenderToken) ebookRenderedZoom = targetQ;
      } catch {}
    }, 240);
  }

  function zoomBookAt(nextZoom, clientX = null, clientY = null) {
    const clamped = Math.max(EBOOK_MIN_ZOOM, Math.min(EBOOK_MAX_ZOOM, nextZoom));
    const oldZoom = ebookZoom;
    if (Math.abs(clamped - oldZoom) < 0.001) return;

    const stageWrap = document.getElementById('bookStageWrap');
    if (stageWrap && clientX !== null && clientY !== null) {
      const rect = stageWrap.getBoundingClientRect();
      const mx = clientX - (rect.left + rect.width / 2);
      const my = clientY - (rect.top + rect.height / 2);
      const ratio = clamped / oldZoom;
      ebookPanX = mx - (mx - ebookPanX) * ratio;
      ebookPanY = my - (my - ebookPanY) * ratio;
    } else {
      const ratio = clamped / oldZoom;
      ebookPanX *= ratio;
      ebookPanY *= ratio;
    }

    ebookZoom = clamped;
    applyBookTransform();
    scheduleHiResRedraw();
  }

  function resetBookView() {
    ebookZoom = 1.0;
    ebookPanX = 0;
    ebookPanY = 0;
    applyBookTransform();
    scheduleHiResRedraw();
  }

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  // Restore last page for default book
  if (ebookProgressMap[currentEbookId]) {
    ebookPage = Math.max(1, parseInt(ebookProgressMap[currentEbookId], 10) || 1);
  }

  function saveEbookProgress(bookId, page) {
    ebookProgressMap[bookId] = page;
    localStorage.setItem(EBOOK_STORE.progress, JSON.stringify(ebookProgressMap));
  }

  function saveEbookBookmarks() {
    localStorage.setItem(EBOOK_STORE.bookmarks, JSON.stringify(ebookBookmarksMap));
  }

  function playPageFlipSound() {
    if (!ebookFlipSound || document.documentElement.getAttribute('data-quiet') === '1') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const dur = 0.14;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const env = Math.sin((i / bufSize) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.22;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(650, ctx.currentTime + dur);
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      setTimeout(() => {
        try { ctx.close(); } catch {}
      }, 240);
    } catch {}
  }

  function getEbookStep() {
    return ebookSpreadMode === 'spread' ? 2 : 1;
  }

  function goToEbookPage(targetPage, dir = '') {
    const clamped = Math.max(1, Math.min(ebookTotalPages || 9999, targetPage));
    if (clamped === ebookPage && !dir) return;
    ebookPage = clamped;
    ebookLastFlipDir = dir;
    ebookPanX = 0;
    ebookPanY = 0;
    saveEbookProgress(currentEbookId, ebookPage);
    if (dir) playPageFlipSound();
    renderEbookPagesOnly();
  }

  async function loadPdfDocument(src) {
    if (pdfDocCache[src]) return pdfDocCache[src];
    const task = window.pdfjsLib.getDocument({
      url: src,
      cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
      cMapPacked: true
    });
    const doc = await task.promise;
    pdfDocCache[src] = doc;
    return doc;
  }

  async function renderPdfPageToCanvas(pdfDoc, pageNum, canvas, targetWidth, zoomHint = 1) {
    const page = await pdfDoc.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult = Math.min(Math.max(1, zoomHint), 2.5);
    const rawScale = (targetWidth / unscaledViewport.width) * dpr * qualityMult;
    const maxDim = Math.max(unscaledViewport.width, unscaledViewport.height);
    const cappedScale = Math.min(rawScale, 2800 / maxDim);
    const viewport = page.getViewport({ scale: cappedScale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(targetWidth)}px`;
    canvas.style.height = `${Math.floor((unscaledViewport.height / unscaledViewport.width) * targetWidth)}px`;

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fdfaf3';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
  }

  async function renderEbookPagesOnly() {
    const stageWrap = document.getElementById('bookStageWrap');
    if (!stageWrap) return;

    const isLocal = currentEbookId === 'local' && localPdfUrl;
    const book = EBOOKS.find((b) => b.id === currentEbookId) || EBOOKS[0];
    const baseSrc = isLocal ? localPdfUrl : book.file;
    const token = ++ebookRenderToken;

    // Fallback to native iframe if PDF.js is unavailable (e.g. offline first load)
    if (!window.pdfjsLib) {
      stageWrap.innerHTML = `
        <div class="ebook-frame-wrap" style="width:100%">
          <iframe class="ebook-frame" src="${escapeHtml(`${baseSrc}#page=${ebookPage}&view=FitH`)}" title="電子課本 PDF 閱讀器"></iframe>
        </div>
      `;
      return;
    }

    const isSpread = ebookSpreadMode === 'spread';
    const bookmarks = ebookBookmarksMap[currentEbookId] || [];

    // Show subtle loading only if book not cached yet
    if (!pdfDocCache[baseSrc]) {
      stageWrap.innerHTML = `
        <div class="book-spread single-mode">
          <div class="book-loading">
            <span class="m-dot yellow"></span>
            <span>正在翻開課本，請稍候...</span>
          </div>
        </div>
      `;
    }

    try {
      const pdfDoc = await loadPdfDocument(baseSrc);
      if (token !== ebookRenderToken) return;

      ebookTotalPages = pdfDoc.numPages;
      if (ebookPage > ebookTotalPages) ebookPage = ebookTotalPages;

      const leftPageNum = ebookPage;
      const rightPageNum = isSpread && ebookPage + 1 <= ebookTotalPages ? ebookPage + 1 : null;
      const isBookmarked = bookmarks.includes(leftPageNum) || (rightPageNum && bookmarks.includes(rightPageNum));

      const samplePage = await pdfDoc.getPage(leftPageNum);
      if (token !== ebookRenderToken) return;
      const sampleVp = samplePage.getViewport({ scale: 1 });
      const pageAspect = sampleVp.width / sampleVp.height;

      const stageW = Math.max(260, stageWrap.clientWidth - (window.innerWidth <= 768 ? 14 : 32));
      const stageH = Math.max(280, stageWrap.clientHeight - 12);
      const fitW = rightPageNum
        ? Math.min(stageW / 2, stageH * pageAspect)
        : Math.min(stageW, stageH * pageAspect);
      const pageWidth = Math.max(180, Math.floor(fitW));

      ebookBasePageWidth = pageWidth;
      ebookCurrentDoc = pdfDoc;
      ebookCurrentLeftPage = leftPageNum;
      ebookCurrentRightPage = rightPageNum;
      const renderQ = Math.min(Math.max(1, ebookZoom), 2.5);
      ebookRenderedZoom = renderQ;

      const flipClass =
        ebookLastFlipDir === 'next' ? 'flip-next' : ebookLastFlipDir === 'prev' ? 'flip-prev' : '';
      ebookLastFlipDir = '';

      stageWrap.innerHTML = `
        <button type="button" class="book-nav-arrow prev" id="bookPrevArrow" title="上一頁（←）" ${leftPageNum <= 1 ? 'disabled' : ''}>‹</button>
        <div class="book-pan-layer" id="bookPanLayer">
          <div class="book-spread ${rightPageNum ? '' : 'single-mode'} ${flipClass}" id="bookSpread">
            <button type="button" class="book-ribbon-btn ${isBookmarked ? 'bookmarked' : ''}" id="bookRibbonBtn" title="${isBookmarked ? '移除此頁書籤' : '夾入書籤'}"></button>
            <div class="book-page-slot left-page" id="bookLeftSlot" title="${rightPageNum ? '點擊翻上一頁（拖拉可移動）' : '點擊左側上一頁、右側下一頁（拖拉可移動）'}">
              <canvas id="bookCanvasLeft"></canvas>
              <span class="book-page-num">p. ${leftPageNum}</span>
            </div>
            ${
              rightPageNum
                ? `
              <div class="book-spine-shadow" aria-hidden="true"></div>
              <div class="book-page-slot right-page" id="bookRightSlot" title="點擊翻下一頁（拖拉可移動）">
                <canvas id="bookCanvasRight"></canvas>
                <span class="book-page-num">p. ${rightPageNum}</span>
              </div>
            `
                : ''
            }
          </div>
        </div>
        <button type="button" class="book-nav-arrow next" id="bookNextArrow" title="下一頁（→）" ${(rightPageNum || leftPageNum) >= ebookTotalPages ? 'disabled' : ''}>›</button>
      `;

      applyBookTransform();

      // Render canvases
      const leftCanvas = document.getElementById('bookCanvasLeft');
      if (leftCanvas) {
        await renderPdfPageToCanvas(pdfDoc, leftPageNum, leftCanvas, pageWidth, renderQ);
      }
      if (token !== ebookRenderToken) return;

      if (rightPageNum) {
        const rightCanvas = document.getElementById('bookCanvasRight');
        if (rightCanvas) {
          await renderPdfPageToCanvas(pdfDoc, rightPageNum, rightCanvas, pageWidth, renderQ);
        }
      }
      if (token !== ebookRenderToken) return;

      // Update scrubber & page counters
      const scrubber = document.getElementById('bookScrubber');
      const pageCounter = document.getElementById('bookPageCounter');
      const pageInput = document.getElementById('ebookPageInput');
      if (scrubber) {
        scrubber.max = String(ebookTotalPages);
        scrubber.value = String(leftPageNum);
      }
      if (pageCounter) {
        pageCounter.textContent = rightPageNum
          ? `第 ${leftPageNum}–${rightPageNum} 頁 / 共 ${ebookTotalPages} 頁`
          : `第 ${leftPageNum} 頁 / 共 ${ebookTotalPages} 頁`;
      }
      if (pageInput) {
        pageInput.max = String(ebookTotalPages);
        pageInput.value = String(leftPageNum);
      }

      // Highlight matching quick-jump pill
      chapterContainer.querySelectorAll('[data-ebook-page]').forEach((btn) => {
        const p = parseInt(btn.dataset.ebookPage, 10);
        btn.classList.toggle('active', p === leftPageNum || p === rightPageNum);
      });

      // Bind arrows, page clicks & bookmark ribbon
      const prevArrow = document.getElementById('bookPrevArrow');
      const nextArrow = document.getElementById('bookNextArrow');
      if (prevArrow) prevArrow.addEventListener('click', () => goToEbookPage(ebookPage - getEbookStep(), 'prev'));
      if (nextArrow) nextArrow.addEventListener('click', () => goToEbookPage(ebookPage + getEbookStep(), 'next'));

      const leftSlot = document.getElementById('bookLeftSlot');
      const rightSlot = document.getElementById('bookRightSlot');
      if (leftSlot) {
        leftSlot.addEventListener('click', (e) => {
          if (Date.now() < ebookSuppressClickUntil || ebookZoom > 1.05) return;
          if (rightPageNum) {
            if (ebookPage > 1) goToEbookPage(ebookPage - getEbookStep(), 'prev');
          } else {
            const rect = leftSlot.getBoundingClientRect();
            const isLeftHalf = e.clientX - rect.left < rect.width * 0.4;
            if (isLeftHalf && ebookPage > 1) goToEbookPage(ebookPage - 1, 'prev');
            else if (!isLeftHalf && ebookPage < ebookTotalPages) goToEbookPage(ebookPage + 1, 'next');
          }
        });
      }
      if (rightSlot) {
        rightSlot.addEventListener('click', () => {
          if (Date.now() < ebookSuppressClickUntil || ebookZoom > 1.05) return;
          if ((rightPageNum || leftPageNum) < ebookTotalPages) {
            goToEbookPage(ebookPage + getEbookStep(), 'next');
          }
        });
      }

      const ribbonBtn = document.getElementById('bookRibbonBtn');
      if (ribbonBtn) {
        ribbonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const list = ebookBookmarksMap[currentEbookId] || [];
          const target = leftPageNum;
          const idx = list.indexOf(target);
          if (idx >= 0) {
            list.splice(idx, 1);
            showToast(`已移除第 ${target} 頁書籤`);
          } else {
            list.push(target);
            list.sort((a, b) => a - b);
            showToast(`已夾入第 ${target} 頁書籤`);
          }
          ebookBookmarksMap[currentEbookId] = list;
          saveEbookBookmarks();
          renderEbook();
        });
      }
    } catch (err) {
      if (token !== ebookRenderToken) return;
      stageWrap.innerHTML = `
        <div class="book-spread single-mode">
          <div class="book-loading">
            <span class="m-dot red"></span>
            <span>無法以擬真書本載入此 PDF（${escapeHtml(err?.message || '網路或格式問題')}）</span>
            <a class="btn-outline" href="${escapeHtml(baseSrc)}" target="_blank" rel="noopener" style="text-decoration:none;margin-top:6px">改用新分頁開啟 PDF</a>
          </div>
        </div>
      `;
    }
  }

  // Keyboard arrows & Esc for Physical Book Reader
  document.addEventListener('keydown', (e) => {
    if (currentView !== 'ebook') return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      goToEbookPage(ebookPage + getEbookStep(), 'next');
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      goToEbookPage(ebookPage - getEbookStep(), 'prev');
    } else if (e.key === 'Escape' && ebookFullscreen) {
      ebookFullscreen = false;
      renderEbook();
    } else if (e.key === '0' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      resetBookView();
    }
  });

  window.addEventListener('resize', () => {
    if (currentView !== 'ebook') return;
    if (ebookResizeTimer) clearTimeout(ebookResizeTimer);
    ebookResizeTimer = setTimeout(() => {
      if (currentView === 'ebook') renderEbookPagesOnly();
    }, 180);
  });

  function bindBookStageInteractions(stageWrap) {
    if (!stageWrap) return;

    // 1. Mouse wheel zoom centered on cursor
    stageWrap.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = Math.max(-160, Math.min(160, e.deltaY));
        const factor = Math.exp(-delta * 0.0018);
        zoomBookAt(ebookZoom * factor, e.clientX, e.clientY);
      },
      { passive: false }
    );

    // 2. Pointer drag to pan (mouse & touch) + 2-finger pinch zoom
    const activePointers = new Map();
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let panStartX = 0;
    let panStartY = 0;
    let dragMoved = 0;
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let pinchCenterX = 0;
    let pinchCenterY = 0;

    stageWrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.book-nav-arrow, .book-ribbon-btn')) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        stageWrap.setPointerCapture(e.pointerId);
      } catch {}

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartZoom = ebookZoom;
        pinchCenterX = (pts[0].x + pts[1].x) / 2;
        pinchCenterY = (pts[0].y + pts[1].y) / 2;
        isDragging = false;
        stageWrap.classList.remove('is-dragging');
        return;
      }

      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      panStartX = ebookPanX;
      panStartY = ebookPanY;
      dragMoved = 0;
      stageWrap.classList.add('is-dragging');
    });

    stageWrap.addEventListener('pointermove', (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const cx = (pts[0].x + pts[1].x) / 2;
        const cy = (pts[0].y + pts[1].y) / 2;
        const targetZoom = pinchStartZoom * (dist / pinchStartDist);
        zoomBookAt(targetZoom, cx, cy);
        pinchCenterX = cx;
        pinchCenterY = cy;
        ebookSuppressClickUntil = Date.now() + 260;
        return;
      }

      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));

      if (dragMoved > 4) {
        ebookPanX = panStartX + dx;
        ebookPanY = panStartY + dy;
        applyBookTransform();
      }
    });

    function finishPointer(e) {
      if (activePointers.has(e.pointerId)) {
        activePointers.delete(e.pointerId);
      }
      if (dragMoved > 5) {
        ebookSuppressClickUntil = Date.now() + 260;
        // Single-finger quick horizontal swipe flips page on touch when near 100%
        if (e.pointerType === 'touch' && activePointers.size === 0 && ebookZoom <= 1.05) {
          const dx = e.clientX - dragStartX;
          const dy = e.clientY - dragStartY;
          if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0 && (ebookCurrentRightPage || ebookCurrentLeftPage) < ebookTotalPages) {
              goToEbookPage(ebookPage + getEbookStep(), 'next');
            } else if (dx > 0 && ebookPage > 1) {
              goToEbookPage(ebookPage - getEbookStep(), 'prev');
            }
          }
        }
      }
      if (activePointers.size === 0) {
        isDragging = false;
        stageWrap.classList.remove('is-dragging');
      }
    }

    stageWrap.addEventListener('pointerup', finishPointer);
    stageWrap.addEventListener('pointercancel', finishPointer);

    // 3. Double-click to reset to 100% or quick-zoom to 175%
    stageWrap.addEventListener('dblclick', (e) => {
      if (e.target.closest('.book-nav-arrow, .book-ribbon-btn')) return;
      e.preventDefault();
      if (Math.abs(ebookZoom - 1.0) > 0.08 || Math.abs(ebookPanX) > 10 || Math.abs(ebookPanY) > 10) {
        resetBookView();
      } else {
        zoomBookAt(1.75, e.clientX, e.clientY);
      }
    });
  }

  function renderEbook() {
    document.body.classList.toggle('ebook-fs-open', ebookFullscreen);
    const isLocal = currentEbookId === 'local' && localPdfUrl;
    const book = EBOOKS.find((b) => b.id === currentEbookId) || EBOOKS[0];
    const baseSrc = isLocal ? localPdfUrl : book.file;
    const bookmarks = ebookBookmarksMap[currentEbookId] || [];

    chapterContainer.innerHTML = `
      <div class="ebook-toolbar">
        <div class="ebook-bookshelf">
          <div class="ebook-book-tabs">
            ${EBOOKS.map(
              (b) => `
              <button class="filter-pill ${currentEbookId === b.id ? 'active' : ''}" data-ebook-id="${b.id}">
                ${escapeHtml(b.title)}
              </button>
            `
            ).join('')}
            ${
              localPdfUrl
                ? `<button class="filter-pill ${currentEbookId === 'local' ? 'active' : ''}" data-ebook-id="local">📄 ${escapeHtml(
                    localPdfName || '本機 PDF'
                  )}</button>`
                : ''
            }
          </div>
          <div class="ebook-actions">
            <button id="openLocalPdfBtn" class="btn-outline" type="button">開啟本機 PDF</button>
            <input id="localPdfInput" type="file" accept="application/pdf,.pdf" style="display:none" />
            <a class="btn-outline" href="${escapeHtml(baseSrc)}" download style="text-decoration:none">下載原檔</a>
          </div>
        </div>

        <div class="ebook-jump-bar">
          <span style="font-size:0.8rem;color:var(--muted);font-weight:600">章節跳頁：</span>
          ${
            !isLocal
              ? book.jumps
                  .map(
                    (j) =>
                      `<button class="filter-pill ${ebookPage === j.page ? 'active' : ''}" data-ebook-page="${j.page}">${escapeHtml(
                        j.label
                      )} (p.${j.page})</button>`
                  )
                  .join('')
              : `<span style="font-size:0.8rem;color:var(--muted)">可使用右側頁碼框或下方進度軸翻頁</span>`
          }
          ${
            bookmarks.length
              ? bookmarks
                  .map(
                    (bp) =>
                      `<button class="filter-pill bookmark-pill ${ebookPage === bp ? 'active' : ''}" data-ebook-page="${bp}" title="我的書籤">🔖 p.${bp}</button>`
                  )
                  .join('')
              : ''
          }
          <form id="ebookPageForm" class="ebook-page-form">
            <input id="ebookPageInput" class="ebook-page-input num" type="number" min="1" value="${ebookPage}" placeholder="頁碼" />
            <button class="btn-outline" type="submit" style="padding:4px 10px;font-size:0.8rem">跳轉</button>
          </form>
        </div>
      </div>

      <!-- 擬真實體書閱讀書桌 -->
      <section class="book-desk ${ebookFullscreen ? 'fullscreen' : ''}" id="bookDesk" data-paper="${ebookPaperMode}">
        <div class="book-desk-bar">
          <div class="book-desk-group">
            <button type="button" class="book-ctrl-btn ${ebookSpreadMode === 'spread' ? 'active' : ''}" data-layout="spread">雙頁攤開</button>
            <button type="button" class="book-ctrl-btn ${ebookSpreadMode === 'single' ? 'active' : ''}" data-layout="single">單頁放大</button>
            <button type="button" class="book-ctrl-btn" id="bookZoomOutBtn" title="縮小">－</button>
            <button type="button" class="book-ctrl-btn zoom-readout" id="bookZoomResetBtn" title="點擊還原 100% 並置中">${Math.round(ebookZoom * 100)}%</button>
            <button type="button" class="book-ctrl-btn" id="bookZoomInBtn" title="放大">＋</button>
          </div>
          <div class="book-desk-group">
            <button type="button" class="book-ctrl-btn ${ebookPaperMode === 'paper' ? 'active' : ''}" data-paper-mode="paper">原色紙</button>
            <button type="button" class="book-ctrl-btn ${ebookPaperMode === 'warm' ? 'active' : ''}" data-paper-mode="warm">護眼暖黃</button>
            <button type="button" class="book-ctrl-btn ${ebookPaperMode === 'night' ? 'active' : ''}" data-paper-mode="night">深夜柔光</button>
            <button type="button" class="book-ctrl-btn ${ebookFlipSound ? 'active' : ''}" id="bookSoundToggleBtn" title="翻書紙張音效">翻書聲：${ebookFlipSound ? '開' : '關'}</button>
            <button type="button" class="book-ctrl-btn ${ebookFullscreen ? 'active' : ''}" id="bookFullscreenBtn">${ebookFullscreen ? '退出全螢幕' : '沉浸全螢幕'}</button>
          </div>
        </div>

        <div class="book-stage-wrap" id="bookStageWrap"></div>

        <div class="book-scrubber-row">
          <span class="num" id="bookPageCounter">第 ${ebookPage} 頁</span>
          <input type="range" id="bookScrubber" class="book-scrubber" min="1" max="${ebookTotalPages}" value="${ebookPage}" aria-label="翻頁進度軸" />
        </div>
        <div class="book-hint-line">滑鼠滾輪自由縮放 · 按住書頁任意拖拉 · 雙擊還原置中 · 點擊左／右書頁或鍵盤 ← → 翻頁</div>
      </section>
    `;

    chapterContainer.querySelectorAll('[data-ebook-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentEbookId = btn.dataset.ebookId;
        ebookPage = Math.max(1, parseInt(ebookProgressMap[currentEbookId] || '1', 10) || 1);
        ebookLastFlipDir = '';
        renderEbook();
      });
    });

    chapterContainer.querySelectorAll('[data-ebook-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = parseInt(btn.dataset.ebookPage, 10) || 1;
        goToEbookPage(target, target >= ebookPage ? 'next' : 'prev');
      });
    });

    const pageForm = document.getElementById('ebookPageForm');
    if (pageForm) {
      pageForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = parseInt(document.getElementById('ebookPageInput')?.value || '1', 10);
        goToEbookPage(Math.max(1, val || 1), val >= ebookPage ? 'next' : 'prev');
      });
    }

    const openLocalBtn = document.getElementById('openLocalPdfBtn');
    const localInput = document.getElementById('localPdfInput');
    if (openLocalBtn && localInput) {
      openLocalBtn.addEventListener('click', () => localInput.click());
      localInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (localPdfUrl) URL.revokeObjectURL(localPdfUrl);
        localPdfUrl = URL.createObjectURL(file);
        localPdfName = file.name;
        currentEbookId = 'local';
        ebookPage = 1;
        renderEbook();
      });
    }

    // Book desk controls
    chapterContainer.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ebookSpreadMode = btn.dataset.layout;
        ebookZoom = 1.0;
        ebookPanX = 0;
        ebookPanY = 0;
        renderEbook();
      });
    });

    chapterContainer.querySelectorAll('[data-paper-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ebookPaperMode = btn.dataset.paperMode;
        localStorage.setItem(EBOOK_STORE.paper, ebookPaperMode);
        const desk = document.getElementById('bookDesk');
        if (desk) desk.setAttribute('data-paper', ebookPaperMode);
        chapterContainer.querySelectorAll('[data-paper-mode]').forEach((b) => {
          b.classList.toggle('active', b.dataset.paperMode === ebookPaperMode);
        });
      });
    });

    const zoomOutBtn = document.getElementById('bookZoomOutBtn');
    const zoomResetBtn = document.getElementById('bookZoomResetBtn');
    const zoomInBtn = document.getElementById('bookZoomInBtn');
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', () => {
        zoomBookAt(ebookZoom / 1.2);
      });
    }
    if (zoomResetBtn) {
      zoomResetBtn.addEventListener('click', () => {
        resetBookView();
      });
    }
    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', () => {
        zoomBookAt(ebookZoom * 1.2);
      });
    }

    const soundBtn = document.getElementById('bookSoundToggleBtn');
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        ebookFlipSound = !ebookFlipSound;
        localStorage.setItem(EBOOK_STORE.sound, ebookFlipSound ? '1' : '0');
        soundBtn.classList.toggle('active', ebookFlipSound);
        soundBtn.textContent = `翻書聲：${ebookFlipSound ? '開' : '關'}`;
        if (ebookFlipSound) playPageFlipSound();
      });
    }

    const fsBtn = document.getElementById('bookFullscreenBtn');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        ebookFullscreen = !ebookFullscreen;
        ebookZoom = 1.0;
        ebookPanX = 0;
        ebookPanY = 0;
        renderEbook();
      });
    }

    const scrubber = document.getElementById('bookScrubber');
    if (scrubber) {
      scrubber.addEventListener('change', () => {
        const target = parseInt(scrubber.value, 10) || 1;
        goToEbookPage(target, target >= ebookPage ? 'next' : 'prev');
      });
    }

    bindBookStageInteractions(document.getElementById('bookStageWrap'));
    renderEbookPagesOnly();
  }

  // ==================== Cute AI Tutor ====================
  function updateChatBadge() {
    if (currentView === 'today') {
      chatContextBadge.textContent = '目前陪伴：今日行動中樞（L1–L6）';
      return;
    }
    if (currentView === 'finalExam') {
      chatContextBadge.textContent = '目前陪伴：🎯 期末考總複習（L1–L6）';
      return;
    }
    if (currentView === 'ebook') {
      chatContextBadge.textContent = '目前陪伴：📖 電子課本閱讀中（L1–L6）';
      return;
    }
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
        '안녕하세요! 我是你的可愛韓文小老師「年糕老師 떡쌤」🍡\n\n點右上角 ⚙️ 輸入 Gemini 或 OpenAI 的 API Key，就可以跟我練習對話、按 🎤 唸韓文，還能點我的回覆下方的 🔊 聽韓文發音喔！'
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

  function setBotMessageContent(div, text) {
    div.innerHTML = '';
    const textNode = document.createElement('div');
    textNode.textContent = text;
    div.appendChild(textNode);

    const krOnly = extractKoreanOnly(text);
    if (krOnly) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'msg-tts-btn';
      btn.textContent = '🔊 朗讀韓文';
      btn.addEventListener('click', () => window.speakKorean(krOnly));
      div.appendChild(btn);
    }
  }

  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `msg ${role}`;
    if (role === 'bot') setBotMessageContent(div, text);
    else div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return div;
  }

  function buildSystemPrompt() {
    if (currentView === 'finalExam' || currentView === 'ebook') {
      const allFormulas = examData.grammarCheatSheet
        .map((g) => `- [${g.lesson}] ${g.formula}（${g.meaning}）：${g.rule}｜陷阱：${g.trap}`)
        .join('\n');
      return `你是「年糕老師 떡쌤」，一位超級可愛、溫柔、有耐心的韓文家教，正在陪使用者衝刺《高麗大學韓國語 1》第 1–6 課期末考！
請使用繁體中文回答，韓文句子旁附中文翻譯或簡短發音提示。
期末考四大題型：
1. 文法運用（L1–L6）
2. 韓翻中（課文 L1–L6）
3. 中翻韓（課文 L1–L6）
4. 10 個單詞（5 韓翻中 + 5 中翻韓，單詞範圍為小考 1–5 即 L1–L5）

第 1–6 課 18 個必考語法總表：
${allFormulas}

必考數字口訣：「時用固有（한/두/세/네 시）、分用漢字（이십 분）」；金額一律漢字數詞且 100/1,000/10,000 前不加 일。
請緊扣期末考範圍幫使用者出題、批改翻譯、拆解文法陷阱與單字記憶，回答簡潔有力！`;
    }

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
      setBotMessageContent(thinkingEl, reply);
      chatHistory.push({ role: 'user', text: trimmed }, { role: 'bot', text: reply });
      if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20);
    } catch (err) {
      setBotMessageContent(
        thinkingEl,
        `哎呀，連線失敗了 (；´д｀)ゞ\n錯誤訊息：${err.message}\n請確認 API Key 與模型名稱是否正確喔！`
      );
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

  // ==================== Web Audio API Lo-Fi Focus Music ====================
  // 絕不自動播放；僅由使用者在設定選單手動開啟
  (function initLofiAudio() {
    const lofiToggleBtn = document.getElementById('lofiToggleBtn');
    const lofiStatus = document.getElementById('lofiStatus');
    const lofiActiveDot = document.getElementById('lofiActiveDot');
    const lofiVolumeRange = document.getElementById('lofiVolumeRange');
    const lofiVolumeVal = document.getElementById('lofiVolumeVal');
    if (!lofiToggleBtn) return;

    let audioCtx = null;
    let masterGain = null;
    let noiseNode = null;
    let chordTimer = null;
    let isPlaying = false;
    let chordIdx = 0;

    // 溫暖柔和的爵士和弦循環：Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (Hz)
    const CHORDS = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94]  // Cmaj7
    ];

    const savedVol = parseInt(localStorage.getItem('kr_wiki_lofi_vol') || '35', 10);
    const initialVol = Number.isFinite(savedVol) ? Math.min(100, Math.max(0, savedVol)) : 35;
    if (lofiVolumeRange) lofiVolumeRange.value = String(initialVol);
    if (lofiVolumeVal) lofiVolumeVal.textContent = `${initialVol}%`;

    function getGainLevel() {
      const v = lofiVolumeRange ? parseInt(lofiVolumeRange.value, 10) : 35;
      return (v / 100) * 0.22;
    }

    function updateLofiUI() {
      if (lofiStatus) {
        lofiStatus.textContent = isPlaying ? '開' : '關';
        lofiStatus.classList.toggle('on', isPlaying);
      }
      if (lofiActiveDot) lofiActiveDot.hidden = !isPlaying;
    }

    function createAmbientRain(ctx, dest) {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.25;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.7;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.14;

      src.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(dest);
      src.start();
      return src;
    }

    function playChord(notes) {
      if (!audioCtx || !masterGain || !isPlaying) return;
      const now = audioCtx.currentTime;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(860, now);
      filter.Q.value = 0.8;

      const chordGain = audioCtx.createGain();
      chordGain.gain.setValueAtTime(0.0001, now);
      chordGain.gain.linearRampToValueAtTime(0.24, now + 0.45);
      chordGain.gain.exponentialRampToValueAtTime(0.0008, now + 3.5);

      filter.connect(chordGain);
      chordGain.connect(masterGain);

      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        // 輕微微調增加類比 Lo-Fi 溫暖感
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((i - 1.5) * 3.5, now);
        osc.connect(filter);
        osc.start(now + i * 0.045);
        osc.stop(now + 3.6);
      });
    }

    function startLofi() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        showToast('此瀏覽器不支援 Web Audio API');
        return;
      }
      if (!audioCtx) {
        audioCtx = new AudioCtx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = getGainLevel();
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      isPlaying = true;
      if (!noiseNode) {
        noiseNode = createAmbientRain(audioCtx, masterGain);
      }
      playChord(CHORDS[chordIdx % CHORDS.length]);
      chordIdx += 1;
      if (chordTimer) clearInterval(chordTimer);
      chordTimer = setInterval(() => {
        if (!isPlaying) return;
        playChord(CHORDS[chordIdx % CHORDS.length]);
        chordIdx += 1;
      }, 3400);
      updateLofiUI();
      showToast('Lo-Fi 專注輕音樂已開啟');
    }

    function stopLofi() {
      isPlaying = false;
      if (chordTimer) {
        clearInterval(chordTimer);
        chordTimer = null;
      }
      if (noiseNode) {
        try { noiseNode.stop(); } catch {}
        noiseNode = null;
      }
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend();
      }
      updateLofiUI();
      showToast('Lo-Fi 輕音樂已關閉');
    }

    lofiToggleBtn.addEventListener('click', () => {
      if (isPlaying) stopLofi();
      else startLofi();
    });

    if (lofiVolumeRange) {
      lofiVolumeRange.addEventListener('input', () => {
        const val = parseInt(lofiVolumeRange.value, 10);
        if (lofiVolumeVal) lofiVolumeVal.textContent = `${val}%`;
        localStorage.setItem('kr_wiki_lofi_vol', String(val));
        if (masterGain && audioCtx) {
          masterGain.gain.linearRampToValueAtTime(getGainLevel(), audioCtx.currentTime + 0.08);
        }
      });
    }
    updateLofiUI();
  })();

  // ==================== PWA Service Worker & Install Guide ====================
  (function initPWA() {
    const offlineDot = document.getElementById('offlineDot');
    const offlineStatusText = document.getElementById('offlineStatusText');
    const installModalBackdrop = document.getElementById('installModalBackdrop');
    const installGuideBody = document.getElementById('installGuideBody');
    const nativeInstallBtn = document.getElementById('nativeInstallBtn');
    const installAppFooterBtn = document.getElementById('installAppFooterBtn');
    const installAppMenuBtn = document.getElementById('installAppMenuBtn');
    const closeInstallModalBtn = document.getElementById('closeInstallModalBtn');
    const doneInstallModalBtn = document.getElementById('doneInstallModalBtn');

    let deferredPrompt = null;

    function updateOnlineStatus() {
      const online = navigator.onLine !== false;
      if (offlineDot) {
        offlineDot.className = `m-dot ${online ? 'green' : 'yellow'}`;
      }
      if (offlineStatusText) {
        offlineStatusText.textContent = online
          ? 'Local-First · 支援離線使用'
          : '目前為離線模式 · 本機筆記與單字仍可正常使用';
      }
    }
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    // Register Service Worker
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (nativeInstallBtn) nativeInstallBtn.hidden = false;
    });

    function buildInstallGuideHtml() {
      const ua = navigator.userAgent || '';
      const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isAndroid = /Android/i.test(ua);
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

      if (isStandalone) {
        return `<p>你目前已經在 <strong>App 獨立視窗模式</strong> 中使用韓文學習筆記！</p>`;
      }
      if (isIOS) {
        return `
          <ol>
            <li>使用 <strong>Safari</strong> 開啟本頁，點擊底部（或右上角）的「<strong>分享</strong>」圖示。</li>
            <li>往下滑選擇「<strong>加入主畫面</strong>」。</li>
            <li>點擊右上角「<strong>新增</strong>」，即可在主畫面離線開啟。</li>
          </ol>
        `;
      }
      if (isAndroid) {
        return `
          <ol>
            <li>若下方有「立即安裝成 App」按鈕，直接點擊即可完成安裝。</li>
            <li>或點擊 Chrome 右上角「<strong>⋮</strong>」選單 →「<strong>安裝應用程式</strong>」或「<strong>加到主畫面</strong>」。</li>
          </ol>
        `;
      }
      return `
        <ol>
          <li>使用 Chrome / Edge 時，點擊網址列右側的「<strong>安裝應用程式</strong>」圖示（或下方安裝按鈕）。</li>
          <li>確認後即可在桌面或開始選單獨立視窗開啟，並支援離線快取。</li>
        </ol>
      `;
    }

    function openInstallModal() {
      closeSettingsDropdown();
      if (!installModalBackdrop) return;
      if (installGuideBody) installGuideBody.innerHTML = buildInstallGuideHtml();
      if (nativeInstallBtn) nativeInstallBtn.hidden = !deferredPrompt;
      installModalBackdrop.classList.add('open');
      installModalBackdrop.setAttribute('aria-hidden', 'false');
    }

    function closeInstallModal() {
      if (!installModalBackdrop) return;
      installModalBackdrop.classList.remove('open');
      installModalBackdrop.setAttribute('aria-hidden', 'true');
    }

    if (installAppFooterBtn) installAppFooterBtn.addEventListener('click', openInstallModal);
    if (installAppMenuBtn) installAppMenuBtn.addEventListener('click', openInstallModal);
    if (closeInstallModalBtn) closeInstallModalBtn.addEventListener('click', closeInstallModal);
    if (doneInstallModalBtn) doneInstallModalBtn.addEventListener('click', closeInstallModal);
    if (installModalBackdrop) {
      installModalBackdrop.addEventListener('click', (e) => {
        if (e.target === installModalBackdrop) closeInstallModal();
      });
    }
    if (nativeInstallBtn) {
      nativeInstallBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        nativeInstallBtn.hidden = true;
        if (choice && choice.outcome === 'accepted') {
          closeInstallModal();
          showToast('已開始安裝韓文學習筆記 App');
        }
      });
    }
  })();

  // Init
  loadSettings();
  renderNav();
  renderMain();
  updateChatBadge();
})();
