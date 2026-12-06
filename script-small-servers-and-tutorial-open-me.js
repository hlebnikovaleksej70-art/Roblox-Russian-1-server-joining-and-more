// ==UserScript==
// @name         Roblox: Зайти на 1-чел сервер + туториал с YouTube
// @namespace    https://github.com/hlebnikovaleksej70-art/Roblox-Russian-1-server-joining-and-more
// @version      1.2.0
// @description  Кнопка входа на малонаселённый сервер, список серверов и видео-туториал с YouTube, выбранный GPT-4o
// @author       YOUR_USER
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/YOUR_USER/YOUR_REPO/main/roblox-small-server.user.js
// @downloadURL  https://raw.githubusercontent.com/YOUR_USER/YOUR_REPO/main/roblox-small-server.user.js
// @match        https://www.roblox.com/*games/*
// @match        https://roblox.com/*games/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @connect      www.youtube.com
// @connect      api.openai.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const CONTAINER_SELECTOR = '#game-details-play-button-container';
  const WRAPPER_ID = 'tm-small-server-wrapper';
  const BUTTON_ID = 'tm-small-server-btn';
  const DEFAULT_TEXT = 'Зайти на 1-чел сервер';
  const RATE_LIMIT_COOLDOWN = 10;

  const YT_QUERY_PREFIX = 'Game In Roblox';   // поисковый запрос: Game In Roblox "название"
  const GPT_MODEL = 'gpt-4o';
  const VIDEO_CANDIDATES = 10;
  const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;  // кэш выбора видео: 7 дней

  /* ---------- Стили ---------- */
  function injectStyles() {
    if (document.getElementById('tm-small-server-style')) return;
    const style = document.createElement('style');
    style.id = 'tm-small-server-style';
    style.textContent = `
      #${WRAPPER_ID} {
        margin-top: 8px;
        width: 100%;
        font-family: "Builder Sans", "Gotham SSm", Arial, sans-serif;
      }
      .tm-row { display: flex; gap: 6px; width: 100%; }
      .tm-btn {
        padding: 8px 12px;
        background: #393b3d;
        color: #e8e8e8;
        border: 1px solid #4a4c4f;
        border-radius: 8px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        line-height: 20px;
        cursor: pointer;
        transition: background .15s ease, border-color .15s ease, transform .05s ease;
      }
      .tm-btn:hover:not(:disabled) { background: #4a4d50; border-color: #6a6d70; }
      .tm-btn:active:not(:disabled) { transform: scale(0.97); }
      .tm-btn:disabled { opacity: .6; cursor: not-allowed; }

      #${BUTTON_ID} { flex: 1 1 auto; }
      #tm-plus-btn { flex: 0 0 38px; padding: 8px 0; font-size: 18px; font-weight: 700; }
      #tm-plus-btn.tm-open { background: #4a4d50; border-color: #6a6d70; }

      #tm-panel, #tm-video {
        margin-top: 6px;
        background: #232527;
        border: 1px solid #4a4c4f;
        border-radius: 8px;
        padding: 8px;
      }
      #tm-panel { display: none; }
      #tm-panel.tm-open { display: block; }
      .tm-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 6px;
        color: #bdbebe;
        font-size: 12px;
      }
      .tm-small-btn { padding: 2px 8px; font-size: 13px; line-height: 18px; }
      .tm-list { max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
      .tm-item {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 6px 8px; background: #2b2d2f; border-radius: 6px; color: #e8e8e8; font-size: 13px;
      }
      .tm-item-info { display: flex; flex-direction: column; line-height: 16px; }
      .tm-item-sub { color: #9a9b9c; font-size: 11px; }
      .tm-join { padding: 4px 12px; font-size: 13px; line-height: 18px; background: #00b06f; border-color: #00b06f; color: #fff; }
      .tm-join:hover:not(:disabled) { background: #00c97f; border-color: #00c97f; }
      .tm-msg { padding: 10px 6px; text-align: center; color: #bdbebe; font-size: 13px; }
      .tm-msg.tm-err { color: #ff8a80; }

      /* Видео */
      .tm-video-actions { display: flex; gap: 4px; }
      .tm-frame {
        position: relative;
        width: 100%;
        padding-top: 56.25%;
        background: #000;
        border-radius: 6px;
        overflow: hidden;
      }
      .tm-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
      .tm-video-title { margin-top: 6px; color: #e8e8e8; font-size: 13px; font-weight: 600; line-height: 17px; }
      .tm-video-meta { color: #9a9b9c; font-size: 11px; margin-top: 2px; }
      .tm-video-reason { color: #bdbebe; font-size: 12px; margin-top: 4px; line-height: 16px; }
      .tm-video-link { color: #6ea8ff; font-size: 12px; text-decoration: none; }
      .tm-video-link:hover { text-decoration: underline; }

      .tm-toast {
        position: fixed; left: 50%; bottom: 30px; transform: translateX(-50%);
        max-width: 90vw; padding: 10px 18px; background: #232527; color: #fff;
        border: 1px solid #4a4c4f; border-radius: 8px;
        font-family: "Builder Sans", Arial, sans-serif; font-size: 14px;
        box-shadow: 0 4px 16px rgba(0,0,0,.5); z-index: 100000;
        opacity: 0; transition: opacity .2s ease; pointer-events: none;
      }
      .tm-toast.tm-show { opacity: 1; }
      .tm-toast.tm-error { border-color: #d9534f; }
    `;
    document.head.appendChild(style);
  }

  /* ---------- Уведомления ---------- */
  let toastTimer = null;
  function notify(message, isError = false) {
    let toast = document.querySelector('.tm-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'tm-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.toggle('tm-error', isError);
    requestAnimationFrame(() => toast.classList.add('tm-show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('tm-show'), 4500);
  }

  /* ---------- Вспомогательные функции ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function getPlaceId() {
    const match = location.pathname.match(/\/games\/(\d+)/);
    return match ? match[1] : null;
  }

  function setButtonState(btn, text, disabled) {
    btn.textContent = text;
    btn.disabled = disabled;
  }

  function startCooldown(btn, seconds, finalText) {
    let left = seconds;
    setButtonState(btn, `Подождите ${left} с...`, true);
    const timer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(timer);
        setButtonState(btn, finalText, false);
      } else {
        btn.textContent = `Подождите ${left} с...`;
      }
    }, 1000);
  }

  function makeError(code, message) {
    const e = new Error(message);
    e.code = code;
    return e;
  }

  function gmRequest(opts) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        timeout: 20000,
        ...opts,
        onload: resolve,
        onerror: () => reject(makeError('NET', 'Сетевая ошибка при запросе к ' + new URL(opts.url).hostname)),
        ontimeout: () => reject(makeError('NET', 'Превышено время ожидания ответа')),
      });
    });
  }

  /* ---------- Серверы Roblox ---------- */
  async function fetchServers(placeId) {
    const url = `https://games.roblox.com/v1/games/${placeId}/servers/Public?sortOrder=Asc&limit=25`;
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });

    if (response.status === 429) {
      throw makeError('RATE_LIMIT', 'Roblox ограничил число запросов (429). Подождите немного и повторите попытку.');
    }
    if (!response.ok) throw makeError('HTTP', `Ошибка HTTP ${response.status}`);

    const json = await response.json();
    const servers = Array.isArray(json.data) ? json.data : [];
    if (servers.length === 0) throw makeError('EMPTY', 'Публичные серверы не найдены — список пуст.');
    return servers;
  }

  function launchServer(placeId, serverId) {
    const launcher = pageWindow.Roblox && pageWindow.Roblox.GameLauncher;
    if (!launcher || typeof launcher.joinGameInstance !== 'function') {
      throw makeError('NO_LAUNCHER', 'Roblox.GameLauncher недоступен. Обновите страницу и попробуйте снова.');
    }
    launcher.joinGameInstance(Number(placeId), serverId);
  }

  /* ---------- Главная кнопка ---------- */
  async function onMainClick(btn) {
    const placeId = getPlaceId();
    if (!placeId) {
      notify('Не удалось определить placeId из URL страницы.', true);
      return;
    }

    setButtonState(btn, 'Поиск сервера...', true);

    try {
      const servers = await fetchServers(placeId);
      const target = servers.find(s => s.playing === 1) || servers[0];

      if (!target || !target.id) {
        notify('Не удалось получить ID сервера.', true);
        setButtonState(btn, DEFAULT_TEXT, false);
        return;
      }

      const maxPlayers = target.maxPlayers || '?';
      setButtonState(btn, `Вход (${target.playing}/${maxPlayers})...`, true);
      notify(`Подключение к серверу: игроков ${target.playing}/${maxPlayers}`);

      launchServer(placeId, target.id);
      setTimeout(() => setButtonState(btn, DEFAULT_TEXT, false), 5000);
    } catch (err) {
      console.error('[Small Server]', err);
      notify(err.message, true);
      if (err.code === 'RATE_LIMIT') startCooldown(btn, RATE_LIMIT_COOLDOWN, DEFAULT_TEXT);
      else setButtonState(btn, DEFAULT_TEXT, false);
    }
  }

  /* ---------- Панель со списком серверов ---------- */
  function renderMessage(list, text, isError = false) {
    list.textContent = '';
    const msg = document.createElement('div');
    msg.className = 'tm-msg' + (isError ? ' tm-err' : '');
    msg.textContent = text;
    list.appendChild(msg);
  }

  function renderServers(list, servers, placeId) {
    list.textContent = '';

    servers.forEach(server => {
      const max = server.maxPlayers || '?';
      const isFull = typeof server.maxPlayers === 'number' && server.playing >= server.maxPlayers;

      const item = document.createElement('div');
      item.className = 'tm-item';

      const info = document.createElement('div');
      info.className = 'tm-item-info';

      const title = document.createElement('span');
      title.textContent = `👤 ${server.playing}/${max}`;
      info.appendChild(title);

      const subParts = [];
      if (typeof server.ping === 'number') subParts.push(`пинг ${Math.round(server.ping)} мс`);
      if (typeof server.fps === 'number') subParts.push(`${Math.round(server.fps)} FPS`);
      if (subParts.length) {
        const sub = document.createElement('span');
        sub.className = 'tm-item-sub';
        sub.textContent = subParts.join(' • ');
        info.appendChild(sub);
      }

      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'tm-btn tm-join';
      joinBtn.textContent = isFull ? 'Полный' : 'Зайти';
      joinBtn.disabled = isFull;

      joinBtn.addEventListener('click', () => {
        try {
          setButtonState(joinBtn, 'Вход...', true);
          notify(`Подключение к серверу: игроков ${server.playing}/${max}`);
          launchServer(placeId, server.id);
          setTimeout(() => setButtonState(joinBtn, 'Зайти', false), 5000);
        } catch (err) {
          console.error('[Small Server]', err);
          notify(err.message, true);
          setButtonState(joinBtn, 'Зайти', false);
        }
      });

      item.appendChild(info);
      item.appendChild(joinBtn);
      list.appendChild(item);
    });
  }

  async function loadPanel(list, refreshBtn) {
    const placeId = getPlaceId();
    if (!placeId) {
      renderMessage(list, 'Не удалось определить placeId из URL.', true);
      return;
    }

    refreshBtn.disabled = true;
    renderMessage(list, 'Загрузка серверов...');

    try {
      const servers = await fetchServers(placeId);
      renderServers(list, servers, placeId);
      refreshBtn.disabled = false;
    } catch (err) {
      console.error('[Small Server]', err);
      renderMessage(list, err.message, true);
      notify(err.message, true);
      if (err.code === 'RATE_LIMIT') startCooldown(refreshBtn, RATE_LIMIT_COOLDOWN, '↻');
      else refreshBtn.disabled = false;
    }
  }

  /* ======================================================
   *  Видео-туториал: YouTube + GPT-4o
   * ====================================================== */

  // --- Информация об игре со страницы ---
  function getGameInfo() {
    const q = sel => document.querySelector(sel);
    const meta = prop => {
      const el = q(`meta[property="${prop}"]`);
      return el ? (el.content || '').trim() : '';
    };

    let name = '';
    const nameEl = q('.game-name') || q('.game-title-container h1') || q('h1');
    if (nameEl) name = nameEl.textContent.trim();
    if (!name) name = meta('og:title');
    if (!name) name = document.title.replace(/\s*[-–|]\s*Roblox\s*$/i, '').trim();

    let description = '';
    const descEl = q('.game-description') || q('#game-details-about-tab-container pre');
    if (descEl) description = descEl.textContent.trim();
    if (!description) description = meta('og:description');

    return { name: name.replace(/"/g, ''), description };
  }

  async function waitForGameInfo() {
    let info = getGameInfo();
    for (let i = 0; i < 10 && (!info.name || !info.description); i++) {
      await sleep(500);
      info = getGameInfo();
    }
    return info;
  }

  // --- Поиск на YouTube (без API-ключа, разбор страницы результатов) ---
  function collectVideos(node, out, seen) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(n => collectVideos(n, out, seen));
      return;
    }
    const v = node.videoRenderer;
    if (v && v.videoId && !seen.has(v.videoId)) {
      seen.add(v.videoId);
      const text = t => (t && (t.simpleText || (t.runs && t.runs.map(r => r.text).join('')))) || '';
      out.push({
        id: v.videoId,
        title: text(v.title),
        channel: text(v.ownerText),
        duration: text(v.lengthText),
        views: text(v.viewCountText),
        published: text(v.publishedTimeText),
      });
    }
    Object.values(node).forEach(n => collectVideos(n, out, seen));
  }

  async function searchYouTube(query) {
    const res = await gmRequest({
      method: 'GET',
      url: 'https://www.youtube.com/results?hl=ru&search_query=' + encodeURIComponent(query),
      headers: {
        'Accept-Language': 'ru,en;q=0.8',
        Cookie: 'CONSENT=YES+1; SOCS=CAI',
      },
    });
    if (res.status !== 200) throw makeError('YT', `YouTube вернул HTTP ${res.status}`);

    const m = res.responseText.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
    if (!m) throw makeError('YT', 'Не удалось разобрать страницу результатов YouTube.');

    let data;
    try { data = JSON.parse(m[1]); }
    catch (e) { throw makeError('YT', 'Ошибка разбора данных YouTube.'); }

    const videos = [];
    collectVideos(data, videos, new Set());
    if (!videos.length) throw makeError('YT', 'На YouTube ничего не найдено по этому запросу.');
    return videos.slice(0, VIDEO_CANDIDATES);
  }

  // --- Выбор видео: GPT-4o ---
  async function gptPick(videos, game, apiKey) {
    const list = videos.map((v, i) =>
      `${i}. "${v.title}" — ${v.channel}, длительность ${v.duration || '?'}, ${v.views || '?'}, ${v.published || ''}`
    ).join('\n');

    const prompt =
      `Игра в Roblox: "${game.name}"\n` +
      `Описание игры: ${game.description ? game.description.slice(0, 1500) : '(нет описания)'}\n\n` +
      `Список видео с YouTube:\n${list}\n\n` +
      `Выбери ОДНО видео, которое лучше всего подходит как туториал/гайд для новичка именно по этой игре ` +
      `(учитывай жанр и механики из описания). Избегай видео про другие игры, чистых «приколов» и слишком длинных стримов. ` +
      `Ответь строго JSON: {"index": число, "reason": "короткое объяснение на русском, 1 предложение"}`;

    const res = await gmRequest({
      method: 'POST',
      url: 'https://api.openai.com/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey,
      },
      data: JSON.stringify({
        model: GPT_MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Ты помогаешь выбрать подходящее обучающее видео. Отвечай только валидным JSON.' },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (res.status === 401) throw makeError('GPT', 'OpenAI: неверный API-ключ (401)');
    if (res.status === 429) throw makeError('GPT', 'OpenAI: лимит запросов или закончились средства (429)');
    if (res.status < 200 || res.status >= 300) throw makeError('GPT', `OpenAI: HTTP ${res.status}`);

    let parsed;
    try {
      const body = JSON.parse(res.responseText);
      parsed = JSON.parse(body.choices[0].message.content);
    } catch (e) {
      throw makeError('GPT', 'OpenAI вернул неожиданный ответ');
    }

    const index = Number(parsed.index);
    if (!Number.isInteger(index) || index < 0 || index >= videos.length) {
      throw makeError('GPT', 'GPT указал несуществующее видео');
    }
    return { index, reason: String(parsed.reason || '').slice(0, 300) };
  }

  // --- Выбор видео без GPT (запасной вариант) ---
  function durationToSeconds(str) {
    if (!str) return 0;
    return str.split(':').reduce((acc, p) => acc * 60 + (parseInt(p, 10) || 0), 0);
  }

  function heuristicPick(videos, game) {
    const keywords = ['tutorial', 'guide', 'how to', 'beginner', 'walkthrough', 'tips',
                      'гайд', 'туториал', 'обучение', 'как ', 'прохождение', 'для новичков', 'советы'];
    const name = game.name.toLowerCase();
    let best = 0, bestScore = -Infinity;

    videos.forEach((v, i) => {
      const t = v.title.toLowerCase();
      let score = 0;
      if (name && t.includes(name)) score += 3;
      keywords.forEach(k => { if (t.includes(k)) score += 2; });
      const sec = durationToSeconds(v.duration);
      if (sec >= 120 && sec <= 1200) score += 1;
      if (sec > 3600) score -= 2;
      const views = parseInt((v.views || '').replace(/\D/g, ''), 10) || 0;
      score += Math.log10(views + 1) * 0.3;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    return { index: best, reason: '' };
  }

  // --- Ключ OpenAI ---
  const getApiKey = () => (typeof GM_getValue === 'function' ? GM_getValue('openai_key', '') : '');

  // --- Кэш ---
  function cacheGet(placeId) {
    try {
      const raw = GM_getValue('video_cache_' + placeId, '');
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (Date.now() - obj.time > CACHE_TTL) return null;
      return obj.data;
    } catch (e) { return null; }
  }
  function cacheSet(placeId, data) {
    try { GM_setValue('video_cache_' + placeId, JSON.stringify({ time: Date.now(), data })); }
    catch (e) { /* ignore */ }
  }

  // --- Интерфейс блока видео ---
  function createVideoBlock() {
    const box = document.createElement('div');
    box.id = 'tm-video';

    const head = document.createElement('div');
    head.className = 'tm-panel-head';
    const headTitle = document.createElement('span');
    headTitle.textContent = '🎬 Туториал по игре';

    const actions = document.createElement('div');
    actions.className = 'tm-video-actions';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'tm-btn tm-small-btn';
    nextBtn.textContent = 'Другое';
    nextBtn.title = 'Показать другое видео из найденных';
    nextBtn.style.display = 'none';

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'tm-btn tm-small-btn';
    reloadBtn.textContent = '↻';
    reloadBtn.title = 'Подобрать видео заново';

    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.className = 'tm-btn tm-small-btn';
    keyBtn.textContent = '⚙';
    keyBtn.title = 'Указать OpenAI API-ключ для выбора видео через GPT-4o';

    actions.append(nextBtn, reloadBtn, keyBtn);
    head.append(headTitle, actions);

    const body = document.createElement('div');
    body.className = 'tm-video-body';

    box.append(head, body);

    const ui = {
      box, body, nextBtn, reloadBtn, keyBtn,
      placeId: null, token: 0, state: null,
    };

    nextBtn.addEventListener('click', () => {
      if (!ui.state) return;
      ui.state.current = (ui.state.current + 1) % ui.state.videos.length;
      ui.state.reason = ui.state.current === ui.state.picked ? ui.state.pickedReason : 'Альтернативный вариант из результатов поиска.';
      renderVideo(ui);
    });

    reloadBtn.addEventListener('click', () => loadVideo(ui, true));

    keyBtn.addEventListener('click', () => {
      const has = !!getApiKey();
      const val = prompt(
        'Введите OpenAI API-ключ (sk-...), чтобы видео выбирал GPT-4o.\n' +
        'Ключ хранится только локально в Violentmonkey.\n' +
        'Оставьте поле пустым и нажмите OK, чтобы удалить ключ' + (has ? ' (сейчас ключ задан).' : '.'),
        ''
      );
      if (val === null) return;
      GM_setValue('openai_key', val.trim());
      notify(val.trim() ? 'Ключ сохранён. Подбираю видео через GPT...' : 'Ключ удалён. GPT отключён.');
      loadVideo(ui, true);
    });

    return ui;
  }

  function setVideoMessage(ui, text, isError = false) {
    ui.body.textContent = '';
    const msg = document.createElement('div');
    msg.className = 'tm-msg' + (isError ? ' tm-err' : '');
    msg.textContent = text;
    ui.body.appendChild(msg);
  }

  function renderVideo(ui) {
    const { videos, current, reason, source } = ui.state;
    const v = videos[current];
    ui.body.textContent = '';

    const frame = document.createElement('div');
    frame.className = 'tm-frame';
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?rel=0`;
    iframe.title = v.title;
    iframe.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.appendChild(iframe);

    const title = document.createElement('div');
    title.className = 'tm-video-title';
    title.textContent = v.title;

    const meta = document.createElement('div');
    meta.className = 'tm-video-meta';
    meta.textContent = [v.channel, v.duration, v.views].filter(Boolean).join(' • ');

    ui.body.append(frame, title, meta);

    const reasonText = (reason ? reason + ' ' : '') + (source ? `(${source})` : '');
    if (reasonText.trim()) {
      const r = document.createElement('div');
      r.className = 'tm-video-reason';
      r.textContent = reasonText.trim();
      ui.body.appendChild(r);
    }

    const link = document.createElement('a');
    link.className = 'tm-video-link';
    link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Открыть на YouTube ↗ (если плеер не загрузился)';
    const linkWrap = document.createElement('div');
    linkWrap.style.marginTop = '6px';
    linkWrap.appendChild(link);
    ui.body.appendChild(linkWrap);

    ui.nextBtn.style.display = videos.length > 1 ? '' : 'none';
  }

  async function loadVideo(ui, force = false) {
    const placeId = getPlaceId();
    if (!placeId) return;

    ui.placeId = placeId;
    const token = ++ui.token;
    ui.state = null;
    ui.nextBtn.style.display = 'none';
    ui.reloadBtn.disabled = true;

    try {
      if (!force) {
        const cached = cacheGet(placeId);
        if (cached) {
          ui.state = cached;
          renderVideo(ui);
          return;
        }
      }

      setVideoMessage(ui, 'Читаю описание игры...');
      const game = await waitForGameInfo();
      if (token !== ui.token) return;
      if (!game.name) throw makeError('INFO', 'Не удалось определить название игры.');

      const query = `${YT_QUERY_PREFIX} "${game.name}"`;
      setVideoMessage(ui, `Ищу на YouTube: ${query}`);
      const videos = await searchYouTube(query);
      if (token !== ui.token) return;

      let pick, source;
      const apiKey = getApiKey();
      if (apiKey) {
        setVideoMessage(ui, `GPT-4o выбирает подходящее видео (${videos.length} вариантов)...`);
        try {
          pick = await gptPick(videos, game, apiKey);
          source = 'выбрано GPT-4o';
        } catch (err) {
          console.warn('[Small Server] GPT:', err);
          notify(err.message + '. Использую обычный подбор.', true);
          pick = heuristicPick(videos, game);
          source = 'подбор без GPT: ' + err.message;
        }
      } else {
        pick = heuristicPick(videos, game);
        source = 'подбор без GPT — нажмите ⚙ и укажите OpenAI API-ключ';
      }
      if (token !== ui.token) return;

      ui.state = {
        videos,
        current: pick.index,
        picked: pick.index,
        pickedReason: pick.reason,
        reason: pick.reason,
        source,
      };
      renderVideo(ui);

      // В кэш кладём только удачный выбор GPT
      if (apiKey && source === 'выбрано GPT-4o') cacheSet(placeId, ui.state);
    } catch (err) {
      console.error('[Small Server]', err);
      if (token === ui.token) setVideoMessage(ui, err.message, true);
    } finally {
      if (token === ui.token) ui.reloadBtn.disabled = false;
    }
  }

  /* ---------- Вставка элементов ---------- */
  let videoUI = null;

  function addButton() {
    const container = document.querySelector(CONTAINER_SELECTOR);
    if (!container || document.getElementById(WRAPPER_ID)) return;

    injectStyles();

    const wrapper = document.createElement('div');
    wrapper.id = WRAPPER_ID;

    // Ряд: основная кнопка + кнопка "+"
    const row = document.createElement('div');
    row.className = 'tm-row';

    const btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.type = 'button';
    btn.className = 'tm-btn';
    btn.textContent = DEFAULT_TEXT;
    btn.addEventListener('click', () => onMainClick(btn));

    const plusBtn = document.createElement('button');
    plusBtn.id = 'tm-plus-btn';
    plusBtn.type = 'button';
    plusBtn.className = 'tm-btn';
    plusBtn.textContent = '+';
    plusBtn.title = 'Показать серверы с наименьшим онлайном';

    row.append(btn, plusBtn);

    // Панель со списком серверов
    const panel = document.createElement('div');
    panel.id = 'tm-panel';

    const head = document.createElement('div');
    head.className = 'tm-panel-head';
    const headTitle = document.createElement('span');
    headTitle.textContent = 'Серверы с наименьшим онлайном';
    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'tm-btn tm-small-btn';
    refreshBtn.textContent = '↻';
    refreshBtn.title = 'Обновить список';
    head.append(headTitle, refreshBtn);

    const list = document.createElement('div');
    list.className = 'tm-list';

    panel.append(head, list);

    refreshBtn.addEventListener('click', () => loadPanel(list, refreshBtn));

    plusBtn.addEventListener('click', () => {
      const open = panel.classList.toggle('tm-open');
      plusBtn.classList.toggle('tm-open', open);
      plusBtn.textContent = open ? '−' : '+';
      if (open) loadPanel(list, refreshBtn);
    });

    // Блок с видео-туториалом (ниже кнопок и списка серверов)
    videoUI = createVideoBlock();

    wrapper.append(row, panel, videoUI.box);
    container.insertAdjacentElement('afterend', wrapper);

    loadVideo(videoUI);
  }

  // Если пользователь перешёл на другую игру без перезагрузки страницы
  function checkPlaceChange() {
    if (!videoUI || !document.getElementById(WRAPPER_ID)) return;
    const pid = getPlaceId();
    if (pid && pid !== videoUI.placeId) loadVideo(videoUI);
  }

  /* ---------- Наблюдение за DOM ---------- */
  const observer = new MutationObserver(() => {
    addButton();
    checkPlaceChange();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  addButton();
})();
