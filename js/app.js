/* Toyo — Official サイトの動き（2026-09-26 刷新）
 * ページ: body[data-page] = home | song | scene | doc。曲ページは body[data-key] と data-root="../../"
 * データ: js/songs.js（SONGS・ARTIST_LINKS・SCENES・MOTION）。歌詞 js/lyrics.js は必要になった時だけ読む
 * 計測: GTM dataLayer（platform_click / song_view / lyric_view / follow_click / hero_cta ＋ preview_play / scene_select）
 * 曲へのリンクは本物の <a href="song/<key>/">（検索エンジン・長押し・新しいタブで開ける）。普通のクリックだけ詳細シートを開く
 */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  // 指・マウスで操作している間はフォーカス枠を出さない（iPhone の Safari は、タップの後でもスクリプトで移したフォーカスに枠を出し、
  // 詳細を開いた時の×や閉じた後のカードに青い四角が重なった・2026-09-27 Toyo 指摘）。Tab などキーボードを使ったら枠を戻す
  addEventListener('pointerdown', () => html.classList.add('pointer'), true);
  addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) html.classList.remove('pointer'); }, true);
  const body = document.body;
  const PAGE = body.dataset.page || 'home';
  const ROOT = body.dataset.root || '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const EDIT = new URLSearchParams(location.search).get('edit') === 'toyomaru-king';
  let motionOff = false;
  try { motionOff = localStorage.getItem('toyo_motion_off') === '1'; } catch (e) {}
  // GTM のデータレイヤーは前の push の値を次のイベントへ持ち越す（試聴に直前のシーン、シーン選択に直前の曲が付いて GA4 に届いた・2026-09-27 本番の送信で確認）。
  // 使わない項目は毎回 undefined で消してから送る
  const DL_KEYS = ['song_title', 'song_key', 'platform', 'location', 'cta', 'scene', 'player'];
  const dl = o => (window.dataLayer = window.dataLayer || []).push(Object.assign(Object.fromEntries(DL_KEYS.map(k => [k, undefined])), o));
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} },
  };
  if (typeof SONGS === 'undefined') return;   // 曲データが読めない時は何もしない（静的な表示のまま・画像も隠さない）
  html.classList.add('js');

  const EN = html.lang === 'en';                          // 英語のページ（/en/）。画面に出す言葉と曲ページの行き先だけを切り替える
  const say = (ja, en) => (EN ? en : ja);
  const MOMENT = html.dataset.moment || 'night';
  const MOMENT_JA = { morning: '朝', day: '昼', evening: '夕方', night: '夜' };
  const SCN = typeof SCENES !== 'undefined' ? SCENES : {};
  const MEDIA = typeof MOTION !== 'undefined' ? MOTION : { hero: {}, covers: {} };
  const PLATS = [
    { k: 'spotify', label: 'Spotify' },
    { k: 'apple', label: 'Apple Music' },
    { k: 'youtube', label: 'YouTube Music' },
    { k: 'amazon', label: 'Amazon Music' },
  ];
  const byKey = new Map(SONGS.map(s => [s.key, s]));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const art = (s, size = 640) => `${ROOT}covers/${s.key}-${size}.webp`;
  const artJpg = s => `${ROOT}covers/${s.key}-640.jpg`;
  const songHref = s => `${ROOT}${EN ? 'en/' : ''}song/${s.key}/`;
  const direct = s => !!(s.spotifyId || s.appleUrl);
  const waiting = s => !!s.isNew && !direct(s);          // 新曲でストア未反映＝配信準備中
  const canPreview = s => !!s.preview;
  const moodOf = s => s.moodJa || s.mood || '';
  const sceneNames = s => (s.scene || []).map(k => SCN[k] && SCN[k].ja).filter(Boolean);
  const srcset = s => `${art(s, 240)} 240w, ${art(s, 640)} 640w, ${art(s, 1280)} 1280w`;
  const imgTag = (s, size, extra = '', sizes = '') =>
    `<img src="${art(s, size)}"${sizes ? ` srcset="${srcset(s)}" sizes="${sizes}"` : ''} alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.removeAttribute('srcset');this.src='${artJpg(s)}'" ${extra}>`;
  const GRID_SIZES = '(max-width:599px) 46vw, (max-width:979px) 31vw, 290px';
  const OPEN_MARK = '<span class="open-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg></span>';   // ジャケを押すと詳細が開く印（Apple の商品カードの＋と同じ意味・曲ページ用に scripts/build_site.mjs にも同じ文字列）
  const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>';

  // 画像のフェードイン。JS が画像を見張っている時だけ隠す（html.imgfade）。3秒たっても読み終わらない画像は出す
  const wireImgs = scope => {
    html.classList.add('imgfade');
    $$('img', scope || document).forEach(img => {
      if (img.dataset.wired) return; img.dataset.wired = '1';
      const done = () => img.classList.add('loaded');
      if (img.complete && img.naturalWidth > 0) done();
      else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); if (!img.dataset.src) setTimeout(done, 3000); }
    });
  };

  // 近づいた画像だけ読む（ブラウザ標準の lazy は先読みが遠く、見ていない一覧の画像まで読むため・300px 手前で読む）
  const lio = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return; const im = en.target; lio.unobserve(im);
    if (im.dataset.srcset) im.srcset = im.dataset.srcset; if (im.dataset.src) im.src = im.dataset.src;
  }), { rootMargin: '300px 0px' }) : null;
  const deferImgs = scope => $$('img[data-src]', scope).forEach(im => {
    if (lio) lio.observe(im); else { if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; }
  });
  const lazyImg = (s, sizes) =>
    `<img data-src="${art(s, 640)}" data-srcset="${srcset(s)}" sizes="${sizes}" alt="" decoding="async" onerror="this.onerror=null;this.removeAttribute('srcset');this.src='${artJpg(s)}'">`;

  // 画面外の動画は止める（電池と発熱を抑える）。ヒーロー・動くジャケ共通
  const vio = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
    const v = en.target; if (v.dataset.userPaused) return;
    en.isIntersecting ? v.play().catch(() => {}) : v.pause();
  })) : null;
  const watchVideo = v => { if (v && vio) vio.observe(v); };
  // MV のループは実際に動き出してから見せる（省電力モード等で自動再生が止められた時に、灰色の再生マークを出さない）
  document.addEventListener('playing', e => { const v = e.target; if (v.classList && v.classList.contains('mv-loop')) v.classList.add('is-on'); }, true);

  /* ---------- MV: ループは無音で自動（動きを止める設定では出さない）・本編は押した時だけ音つきで ---------- */
  const MVS = typeof MV !== 'undefined' ? MV : {};
  const mmss = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  // 細かい画面だけ繰り返し動画の大きい版（2304）を使う。遅い回線は今までの版・読めなければ今までの版へ戻す
  const slowNet = /2g|3g/.test((navigator.connection && navigator.connection.effectiveType) || '');
  const mvBig = () => !slowNet && Math.min(innerWidth, 1144) * (window.devicePixelRatio || 1) > 1400;
  document.addEventListener('error', e => {
    const v = e.target;
    if (v.classList && v.classList.contains('mv-loop') && /-loop-l\.mp4/.test(v.src)) { v.src = v.src.replace('-loop-l.mp4', '-loop.mp4'); v.play().catch(() => {}); }
  }, true);
  const mvFrame = (s, loc) => {
    const m = MVS[s.key]; if (!m) return '';
    const loop = !reduce && !saveData && !motionOff;
    return `<div class="mv-frame" data-mv="${s.key}" style="aspect-ratio:${m.w}/${m.h}">
      <img class="mv-poster" src="${ROOT}media/mv-${s.key}.webp" alt="" decoding="async">
      ${loop ? `<video class="mv-loop" src="${ROOT}media/mv-${s.key}-loop${m.big && mvBig() ? '-l' : ''}.mp4" muted playsinline loop autoplay preload="metadata" aria-hidden="true" tabindex="-1"></video>` : ''}
      <button class="mv-play" type="button" data-mv-play="${s.key}" data-loc="${loc}" aria-label="${say(`MV を見る ${mmss(m.sec)}（${esc(s.title)}・音が出ます）`, `Watch the music video, ${mmss(m.sec)} (${esc(s.title)}, with sound)`)}"><span class="mv-play-i">${ICON_PLAY}</span><span class="mv-play-t">${say('MV を見る', 'Watch the MV')}<span class="mv-dur">${mmss(m.sec)}</span></span></button>
    </div>`;
  };

  /* ---------- 好きなサービスを覚える（1タップで聴けるように） ---------- */
  const PREF = 'toyo_pref_service';
  const prefSvc = () => { const p = store.get(PREF); return PLATS.some(x => x.k === p) ? p : 'spotify'; };
  const svcLabel = k => (PLATS.find(p => p.k === k) || {}).label || k;
  const SHORT = { spotify: 'Spotify', apple: 'Apple', youtube: 'YouTube', amazon: 'Amazon' };
  const listenOn = k => say(`${svcLabel(k)}で聴く`, `Listen on ${svcLabel(k)}`);
  const svcMain = (s, loc) => {
    if (waiting(s)) return `<span class="svc-wait">${say('配信準備中（各サービスに順次反映）', 'Coming soon to streaming services')}</span>`;
    const k = prefSvc();
    return `<a class="svc svc-main" data-svc="${k}" data-key="${s.key}" data-loc="${loc}" href="${esc(s.links[k])}" target="_blank" rel="noopener"><span class="dot ${k}"></span>${listenOn(k)}</a>`;
  };
  const svcOthers = (s, loc) => waiting(s) ? '' : PLATS.filter(p => p.k !== prefSvc()).map(p =>
    `<a class="svc" data-svc="${p.k}" data-key="${s.key}" data-loc="${loc}" href="${esc(s.links[p.k])}" target="_blank" rel="noopener"><span class="dot ${p.k}"></span>${p.label}</a>`).join('');
  const refreshSvc = () => {
    const k = prefSvc();
    $$('.svc-main[data-key]').forEach(a => {
      const s = byKey.get(a.dataset.key); if (!s || waiting(s)) return;
      a.dataset.svc = k; a.href = s.links[k]; a.innerHTML = `<span class="dot ${k}"></span>${listenOn(k)}`;
    });
    $$('[data-others]').forEach(box => { const s = byKey.get(box.dataset.others); if (s) box.innerHTML = svcOthers(s, box.dataset.loc || ''); });
    if (cur) renderPlayerSvc(byKey.get(cur));
  };
  const playBtn = (s, loc) => canPreview(s)
    ? `<button class="play" type="button" data-play="${s.key}" data-loc="${loc}" aria-label="${say(`${esc(s.title)} を試聴`, `${esc(s.title)} – play a preview`)}">${ICON_PLAY}</button>` : '';

  /* ---------- 試聴プレイヤー（30秒・必ず自分で押して開始） ---------- */
  const audio = $('#audio');
  const player = $('#player');
  let lastMedia = null;                    // ロック画面の操作を向ける先（最後に鳴らした試聴 or MV）
  // MV 本編: 枠の中をその場で再生用に差し替える（YouTube に上げた曲は YouTube の埋め込み・それ以外はサイトの動画）
  // 鳴っている MV を全部止める（サイトの動画は pause・YouTube の埋め込みは API に一時停止を送る）。except= 止めない1本
  const stopMv = except => $$('.mv-video').forEach(v => {
    if (v === except) return;
    if (v.tagName === 'VIDEO') v.pause();
    else if (v.contentWindow) v.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', 'https://www.youtube-nocookie.com');
  });
  function playMv(key, btn, loc) {
    const s = byKey.get(key), m = MVS[key]; if (!s || !m) return;
    const fr = btn && btn.closest('.mv-frame') || $(`.mv-frame[data-mv="${key}"]`); if (!fr) return;
    if (audio && !audio.paused) audio.pause();
    const ex = $('.mv-video', fr);
    if (ex) {                                   // もう開いている（ヒーローのボタンを2回押した等）: 作り直さず続きから
      stopMv(ex);
      if (ex.tagName === 'VIDEO') ex.play().catch(() => {});
      ex.focus({ preventScroll: true }); return;
    }
    stopMv();
    fr.innerHTML = m.yt
      ? `<iframe class="mv-video" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.yt)}?autoplay=1&rel=0&playsinline=1&enablejsapi=1" title="${esc(s.title)}（Music Video）" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      : `<video class="mv-video" src="${ROOT}media/mv-${key}.mp4" poster="${ROOT}media/mv-${key}.webp" controls autoplay playsinline preload="auto" aria-label="${esc(s.title)}（Music Video）"></video>`;
    fr.classList.add('is-playing');
    const v = $('.mv-video', fr); if (v) { if (v.play) v.play().catch(() => {}); v.focus({ preventScroll: true }); }
    dl({ event: 'mv_play', song_title: s.title, song_key: key, location: loc || (btn && btn.dataset.loc) || '', player: m.yt ? 'youtube' : 'site' });
  }
  let queue = [], qi = -1, cur = null, lastAuto = false, fails = 0;
  const lists = {};                         // 場所ごとの曲順（「続けて試聴」の順番）
  const listFor = loc => (lists[loc] || lists.all || SONGS).filter(canPreview);
  const setSub = t => { const el = $('#playerSub'); if (el) el.textContent = t; };
  const announce = t => { const el = $('#status'); if (el) { el.textContent = ''; setTimeout(() => (el.textContent = t), 30); } };

  function renderPlayerSvc(s) {
    const a = $('#playerSvc'); if (!a || !s) return;
    if (waiting(s)) {
      a.href = ARTIST_LINKS.spotify; a.dataset.follow = 'spotify'; a.dataset.loc = 'player'; delete a.dataset.svc;
      a.innerHTML = '<span class="dot spotify"></span><span class="svc-label">' + say('フォロー', 'Follow') + '</span>';
    } else {
      const k = prefSvc();
      a.href = s.links[k]; a.dataset.svc = k; a.dataset.key = s.key; a.dataset.loc = 'player'; delete a.dataset.follow;
      a.innerHTML = `<span class="dot ${k}"></span><span class="svc-label">${SHORT[k] || svcLabel(k)}</span>`;
      a.setAttribute('aria-label', say(`${s.title} を ${svcLabel(k)} で聴く`, `Listen to ${s.title} on ${svcLabel(k)}`));
    }
  }
  function renderPlayer(s) {
    if (!player) return;
    player.hidden = false;
    $('#playerArt').src = art(s, 240);
    $('#playerTitle').textContent = s.title;
    setSub(`${say('試聴 30秒', '30-second preview')} · ${moodOf(s)}`);
    renderPlayerSvc(s);
    html.style.setProperty('--player-h', player.offsetHeight + 'px');
    const ps = $('#playerSong'); if (ps) ps.setAttribute('aria-label', say(`${s.title} の${PAGE === 'home' ? '詳細' : 'ページ'}を開く`, `Open the page for ${s.title}`));
  }
  function mediaSession(s) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: s.title, artist: 'Toyo', album: say('試聴', 'Preview'),
        artwork: [{ src: new URL(art(s, 640), location.href).href, sizes: '640x640', type: 'image/webp' }],
      });
    } catch (e) {}
  }
  function load(s) {
    cur = s.key;
    audio.src = `${ROOT}audio/${s.key}.m4a`;
    renderPlayer(s); mediaSession(s); syncPlay();
  }
  function startQueue(list, key, loc, force) {
    const s = byKey.get(key); if (!s || !canPreview(s) || !audio) return;
    const keys = list.filter(canPreview).map(x => x.key);
    if (cur === key && !force) {                       // 同じ曲: 再生/一時停止の切り替え（押した一覧にキューだけ合わせる）
      queue = keys; qi = queue.indexOf(key); if (qi < 0) { queue.unshift(key); qi = 0; }
      audio.paused ? audio.play().catch(() => {}) : audio.pause(); return;
    }
    queue = keys;
    qi = queue.indexOf(key); if (qi < 0) { queue.unshift(key); qi = 0; }
    if (cur === key) { audio.currentTime = 0; audio.play().catch(() => {}); lastAuto = false; fails = 0; dl({ event: 'preview_play', song_title: s.title, song_key: s.key, location: loc || '' }); return; }
    lastAuto = false; fails = 0;
    load(s); audio.play().catch(() => {});
    dl({ event: 'preview_play', song_title: s.title, song_key: s.key, location: loc || '' });
  }
  function next(auto) {
    if (!queue.length) return;
    if (auto && qi >= queue.length - 1) {            // 最後の曲の後は止める（放置で回り続けない）
      setSub(say('最後まで試聴しました · 続きは配信サービスで', 'End of previews · hear the full songs on streaming'));
      syncPlay(); return;
    }
    qi = (qi + 1) % queue.length;
    const s = byKey.get(queue[qi]); if (!s) return;
    lastAuto = !!auto;
    load(s); audio.play().catch(() => {});
    dl({ event: 'preview_play', song_title: s.title, song_key: s.key, location: auto ? 'auto_next' : 'next' });
  }
  function syncPlay() {
    const playing = !!(audio && !audio.paused);
    $$('[data-play]').forEach(b => {
      const on = b.dataset.play === cur && playing;
      b.classList.toggle('is-playing', on);
      const s = byKey.get(b.dataset.play);
      if (s) b.setAttribute('aria-label', say(`${s.title} を${on ? '一時停止' : '試聴'}`, `${s.title} – ${on ? 'pause' : 'play a preview'}`));
    });
    const t = $('#playerToggle');
    if (t) { t.classList.toggle('is-paused', !playing); t.setAttribute('aria-label', playing ? say('一時停止', 'Pause') : say('再生', 'Play')); }
  }
  if (audio) {
    audio.addEventListener('play', syncPlay);
    audio.addEventListener('play', () => { stopMv(); lastMedia = audio; });   // 試聴を始めたら MV は止める（音が重ならない）
    document.addEventListener('play', e => {          // MV を動画の操作ボタンで再開した時も、試聴とほかの MV を止める（play は伝わらないので capture で拾う）
      const v = e.target; if (!(v instanceof HTMLVideoElement) || !v.classList.contains('mv-video')) return;
      if (!audio.paused) audio.pause(); stopMv(v); lastMedia = v;
    }, true);
    audio.addEventListener('pause', syncPlay);
    audio.addEventListener('playing', () => { fails = 0; const s = byKey.get(cur); if (s) setSub(`${say('試聴 30秒', '30-second preview')} · ${moodOf(s)}`); });
    audio.addEventListener('ended', () => next(true));
    audio.addEventListener('error', () => {           // 試聴ファイルが読めない時は案内し、続けて試聴の途中なら次へ
      if (!cur) return;
      setSub(say('この曲の試聴を読み込めませんでした', 'This preview could not be loaded'));
      syncPlay();
      fails++;
      if (lastAuto && fails < queue.length) setTimeout(() => next(true), 900);
    });
    audio.addEventListener('timeupdate', () => {
      const bar = $('#playerBar'); if (bar && audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + '%';
    });
    const toggle = $('#playerToggle');
    toggle && toggle.addEventListener('click', () => { if (!cur) return; audio.paused ? audio.play().catch(() => {}) : audio.pause(); });
    const nx = $('#playerNext'); nx && nx.addEventListener('click', () => next(false));
    const ps = $('#playerSong');
    ps && ps.addEventListener('click', () => {
      if (!cur) return;
      if (PAGE === 'home') openSheet(cur);
      else if (cur === body.dataset.key) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });   // 同じ曲のページを読み直して試聴を止めない
      else location.href = songHref(byKey.get(cur));
    });
    if ('mediaSession' in navigator) {                  // ロック画面・イヤホンの操作は、最後に鳴らした方（試聴 or MV）へ
      const act = () => (lastMedia && lastMedia.isConnected ? lastMedia : audio);
      try {
        navigator.mediaSession.setActionHandler('play', () => { act().play().catch(() => {}); });
        navigator.mediaSession.setActionHandler('pause', () => act().pause());
        navigator.mediaSession.setActionHandler('nexttrack', () => next(false));
      } catch (e) {}
    }
    addEventListener('resize', () => { if (player && !player.hidden) html.style.setProperty('--player-h', player.offsetHeight + 'px'); });
  }

  /* ---------- 歌詞（必要になった時だけ読み込む・失敗したら次に開いた時にもう一度） ---------- */
  let lyricsLoading = null;
  const ensureLyrics = () => {
    if (typeof LYRICS !== 'undefined') return Promise.resolve(true);
    if (!lyricsLoading) lyricsLoading = new Promise(res => {
      const sc = document.createElement('script');
      sc.src = `${ROOT}js/lyrics.js?v=14`;
      sc.onload = () => res(true);
      sc.onerror = () => { lyricsLoading = null; sc.remove(); res(false); };
      document.head.appendChild(sc);
    });
    return lyricsLoading;
  };

  /* ---------- 歌詞カード（詳細画面・2026-09-27 Toyo 採用の D 案）: 冒頭だけ見せ、「続きを読む」で同じ場所に全文 ---------- */
  function fillLyricCard(s) {
    const card = $(`[data-lyric-card="${s.key}"]`, sheetInner); if (!card) return;
    const pre = $('.lyric-body', card), more = $('[data-lyric-more]', card);
    ensureLyrics().then(ok => {
      if (!card.isConnected) return;
      if (ok && typeof LYRICS !== 'undefined' && LYRICS[s.key]) {
        // たたんだ時は「空行を飛ばした最初の4行」だけ（段落の長さは曲ごとに違い、高さで切ると空行が入って隙間になった）
        card._full = LYRICS[s.key].trim();
        card._preview = card._full.split('\n').filter(l => l.trim()).slice(0, 4).join('\n');
        pre.textContent = card._preview;
        more.hidden = card._preview === card._full;                 // 短くて全部見えている時は「続きを読む」を出さない
        card.classList.toggle('is-short', more.hidden);
      } else if (ok) { pre.textContent = '歌詞は準備中です。'; card.classList.add('is-short'); }
      else { pre.innerHTML = `歌詞を読み込めませんでした。<a class="text-link" href="${songHref(s)}">この曲のページで読む</a>`; card.classList.add('is-short'); }
    });
  }
  function toggleLyrics(btn) {
    const card = btn.closest('.lyric-card'); if (!card) return;
    const open = card.classList.toggle('is-open');
    const pre = $('.lyric-body', card); if (pre && card._full) pre.textContent = open ? card._full : card._preview;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? '閉じる ↑' : '続きを読む ↓';
    if (open) { const s = byKey.get(card.dataset.lyricCard); dl({ event: 'lyric_view', song_title: s ? s.title : '', song_key: card.dataset.lyricCard }); }
    else card.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- 共有（S1 案: 「共有する」＝スマホの共有画面／「リンクをコピー」を同じ大きさで並べる・2026-09-27） ---------- */
  const CAN_SHARE = !!navigator.share;
  const shareBlock = s => `<div class="share"><p class="share-h">この曲を誰かに送る</p>
      <div class="share-row${CAN_SHARE ? '' : ' one'}">${CAN_SHARE ? `<button class="share-btn" type="button" data-share="${s.key}"><svg class="ico-line" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>共有する</button>` : ''}<button class="share-btn" type="button" data-copy-link="${s.key}"><svg class="ico-line" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>リンクをコピー</button></div></div>`;
  async function copyLink(key, btn) {
    const s = byKey.get(key); if (!s) return;
    const url = new URL(songHref(s), location.href).href;
    const done = () => { const h = btn.innerHTML; btn.textContent = say('コピーしました ✓', 'Copied ✓'); announce(say('リンクをコピーしました', 'Link copied')); setTimeout(() => (btn.innerHTML = h), 1800); };
    try { await navigator.clipboard.writeText(url); done(); }
    catch (e) { prompt(say('このリンクをコピーしてください:', 'Copy this link:'), url); }
  }
  // 曲ページは前もって作った HTML に2つとも入っている＝共有画面を開けない端末（主にパソコン）では「共有する」と説明を外す
  if (!CAN_SHARE) $$('.share').forEach(b => { $$('[data-share]', b).forEach(x => x.remove()); const r = $('.share-row', b); r && r.classList.add('one'); const c = $('.share-cap', b); c && c.remove(); });
  async function share(key, btn) {
    const s = byKey.get(key); if (!s) return;
    const url = new URL(songHref(s), location.href).href;
    try {
      if (navigator.share) { await navigator.share({ title: `${s.title} — Toyo`, url }); return; }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        if (btn) { const t = btn.textContent; btn.textContent = 'リンクをコピーしました'; setTimeout(() => (btn.textContent = t), 1800); }
        announce('リンクをコピーしました');
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    prompt(say('この曲のリンク:', 'Link to this song:'), url);
  }

  /* ---------- 曲の詳細シート（トップページ） ---------- */
  const sheet = $('#sheet'), sheetInner = $('#sheetInner');
  let popGuard = false, lastFocus = null, sheetPushed = false, downOnBackdrop = false;
  function motionCover(s, preload = 'metadata') {
    return MEDIA.covers && MEDIA.covers[s.key] && !reduce && !saveData && !motionOff
      ? `<video src="${ROOT}media/cover-${s.key}.mp4" muted playsinline loop autoplay preload="${preload}" poster="${ROOT}media/cover-${s.key}.webp" aria-hidden="true" tabindex="-1"></video>` : '';
  }
  // 閉じた後の後片付け（履歴・URL・動画・フォーカス）。close イベントを待たずに、閉じたその場で1回だけ行う
  let cleaned = true;
  function afterClose() {
    if (cleaned) return; cleaned = true;
    $$('video', sheet).forEach(v => v.pause());
    $$('iframe.mv-video', sheet).forEach(f => f.remove());   // YouTube の埋め込みは外さないと鳴り続ける
    if (sheetPushed && history.state && history.state.sheet) { popGuard = true; history.back(); }
    else if (location.hash.startsWith('#song=')) history.replaceState(null, '', location.pathname + location.search);
    sheetPushed = false;
    const back = lastFocus; lastFocus = null;   // 「戻る」の処理が済んでから、開く前の場所へフォーカスを戻す
    if (back && document.contains(back)) setTimeout(() => back.focus({ preventScroll: true }), 60);
  }
  function closeSheet() { if (sheet && sheet.open) sheet.close(); afterClose(); }
  function openSheet(key, fromHash) {
    const s = byKey.get(key); if (!s) return;
    if (!sheet || typeof sheet.showModal !== 'function') { location.href = songHref(s); return; }
    const scenes = sceneNames(s);
    sheetInner.innerHTML = `
      <button class="sheet-close" type="button" data-close aria-label="閉じる">×</button>
      <div class="sheet-body">
        <div class="sheet-art">${imgTag(s, 1280, `alt="${esc(s.title)} のジャケット"`).replace('alt="" ', '')}${motionCover(s, 'auto')}</div>
        <div>
          ${s.isNew ? '<p class="kicker">NEW</p>' : ''}
          <h2 class="sheet-title" id="sheetTitle">${esc(s.title)}</h2>
          <p class="sheet-meta">${esc(moodOf(s))}${scenes.length ? ' · ' + esc(scenes.join(' / ')) : ''}</p>
          <div class="sheet-row">${playBtn(s, 'sheet')}${svcMain(s, 'sheet')}</div>
          <div class="sheet-others" data-others="${s.key}" data-loc="sheet">${svcOthers(s, 'sheet')}</div>
          ${MVS[s.key] ? `<div class="sheet-mv"><p class="sheet-mv-label">MUSIC VIDEO</p>${mvFrame(s, 'sheet')}</div>` : ''}
          ${waiting(s) ? `<div class="sheet-row"><a class="svc" data-follow="spotify" data-loc="sheet" href="${ARTIST_LINKS.spotify}" target="_blank" rel="noopener"><span class="dot spotify"></span>Spotify でフォローして待つ</a></div>` : ''}
          <div class="lyric-card" data-lyric-card="${s.key}"><p class="lyric-kicker">LYRICS</p><pre class="lyric-body">読み込み中…</pre><button class="lyric-more" type="button" data-lyric-more aria-expanded="false" hidden>続きを読む ↓</button></div>
          ${shareBlock(s)}
          <a class="page-link" href="${songHref(s)}">この曲のページを開く ↗</a>
        </div>
      </div>`;
    sheet.setAttribute('aria-labelledby', 'sheetTitle');
    fillLyricCard(s);
    wireImgs(sheetInner);
    syncPlay();
    if (!sheet.open) {
      cleaned = false;
      lastFocus = document.activeElement;
      sheet.showModal();
      if (fromHash) { sheetPushed = false; history.replaceState(null, '', '#song=' + key); }   // 共有リンクから来た人: 閉じても前のサイトへ戻らない
      else { sheetPushed = true; history.pushState({ sheet: key }, '', '#song=' + key); }   // アドレスバーの URL でもこの曲を共有できる
    } else history.replaceState(sheetPushed ? { sheet: key } : null, '', '#song=' + key);
    sheetInner.scrollTop = 0; sheet.scrollTop = 0;
    dl({ event: 'song_view', song_title: s.title, song_key: s.key, location: 'sheet' });
  }
  if (sheet) {
    // 外側（背景）を押して離した時だけ閉じる（文字を選んで外まで引っぱった時は閉じない）
    sheet.addEventListener('pointerdown', e => { downOnBackdrop = e.target === sheet; });
    sheet.addEventListener('click', e => { if (e.target === sheet && downOnBackdrop) closeSheet(); downOnBackdrop = false; });
    sheet.addEventListener('close', afterClose);   // Esc キーで閉じた時もここで後片付け
    addEventListener('popstate', () => { if (popGuard) { popGuard = false; return; } if (sheet.open) { sheetPushed = false; closeSheet(); } });
  }

  /* ---------- クリックの受け口（まとめて1か所） ---------- */
  let railMoved = false;
  const modified = e => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0;
  document.addEventListener('click', e => {
    const t = e.target;
    const pb = t.closest('[data-play]');
    if (pb) {
      e.preventDefault();
      const loc = pb.dataset.loc || '';
      startQueue(listFor(loc), pb.dataset.play, loc);
      if (loc === 'hero') dl({ event: 'hero_cta', cta: 'now_play' });
      return;
    }
    const sv = t.closest('[data-svc]');
    if (sv) {
      const k = sv.dataset.svc, s = byKey.get(sv.dataset.key || '');
      store.set(PREF, k);
      dl({ event: 'platform_click', song_title: s ? s.title : '', song_key: s ? s.key : '', platform: k, location: sv.dataset.loc || '' });
      setTimeout(refreshSvc, 0);
      return;
    }
    const fb = t.closest('[data-follow]');
    if (fb) { dl({ event: 'follow_click', platform: fb.dataset.follow, location: fb.dataset.loc || 'follow' }); return; }
    if (t.closest('[data-close]')) { closeSheet(); return; }
    const sh = t.closest('[data-share]');
    if (sh) { share(sh.dataset.share, sh); return; }
    const cl = t.closest('[data-copy-link]');
    if (cl) { copyLink(cl.dataset.copyLink, cl); return; }
    const lm = t.closest('[data-lyric-more]');
    if (lm) { toggleLyrics(lm); return; }
    const mp = t.closest('[data-mv-play]');
    if (mp) { e.preventDefault(); playMv(mp.dataset.mvPlay, mp); return; }
    const mg = t.closest('[data-mv-go]');               // ヒーローの「MV を見る」: その場で再生を始めてから MV の欄へ移る（音つき再生は押した瞬間でないと許されない）
    if (mg) {
      e.preventDefault(); playMv(mg.dataset.mvGo, $(`#mv [data-mv-play="${mg.dataset.mvGo}"]`), 'hero');
      const sec = $('#mv'); sec && sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return;
    }
    if (PAGE !== 'home') return;
    const op = t.closest('[data-open]');
    if (!op) return;
    if (body.classList.contains('editing')) { e.preventDefault(); return; }   // 並べ替え中は開かない
    if (modified(e)) return;                                                     // ⌘/Ctrl クリックは曲ページを新しいタブで
    e.preventDefault();
    if (op.closest('.rail') && railMoved) return;                                // 帯をドラッグした直後の誤クリック
    openSheet(op.dataset.open);
  });

  /* ---------- ナビ（ヒーローを過ぎたら背景を付ける） ---------- */
  const bar = $('#bar'), hero = $('#top');
  if (bar && hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => bar.classList.toggle('is-solid', !en.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(hero);
  } else if (bar) bar.classList.add('is-solid');

  // ページ内リンクはなめらかに（ネイティブのスクロール）
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const el = document.querySelector(id); if (!el) return;
    e.preventDefault(); el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!el.matches('a,button,input,[tabindex]')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }));
  const barFollow = $('#barFollow'); if (barFollow) { barFollow.dataset.follow = 'spotify'; barFollow.dataset.loc = 'nav'; }

  /* ================= 曲ページ ================= */
  if (PAGE === 'song') {
    const s = byKey.get(body.dataset.key);
    if (s) {
      lists.song = [s, ...$$('[data-related]').map(el => byKey.get(el.dataset.related)).filter(Boolean)];
      lists.all = lists.song;
      refreshSvc();
      const sa = $('.song-art');
      if (sa && !$('video', sa)) { sa.insertAdjacentHTML('beforeend', motionCover(s, 'auto')); watchVideo($('video', sa)); }
      const sm = $('#songMv');
      if (sm && MVS[s.key]) { sm.innerHTML = `<h2 id="mvTitle">MUSIC VIDEO</h2>${mvFrame(s, 'song_page')}`; sm.hidden = false; watchVideo($('.mv-loop', sm)); }
      dl({ event: 'song_view', song_title: s.title, song_key: s.key, location: 'song_page' });
    }
    // 英語のページ: 日本語・ローマ字・英訳を出す／隠す（1つは必ず残す・選んだ形は端末に覚える）
    const ll = $('.lls'), tabs = $$('[data-ll]');
    if (ll && tabs.length) {
      const KEY = 'toyo_lyrics_show', show = () => tabs.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.ll);
      const paint = on => tabs.forEach(b => { const v = on.includes(b.dataset.ll); b.setAttribute('aria-pressed', v); ll.classList.toggle('no-' + b.dataset.ll, !v); });
      const saved = (store.get(KEY) || '').split(',').filter(k => tabs.some(b => b.dataset.ll === k));
      if (saved.length) paint(saved);
      tabs.forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.ll, now = show(), on = now.includes(k) ? now.filter(x => x !== k) : [...now, k];
        if (!on.length) return;
        paint(on); store.set(KEY, on.join(',')); dl({ event: 'lyrics_view', song_key: body.dataset.key, location: on.join('+') });
      }));
    }
    wireImgs();
    syncPlay();
    return;
  }
  if (PAGE === 'scene') { lists.all = $$('.card[data-key]').map(el => byKey.get(el.dataset.key)).filter(Boolean); syncPlay(); }   // 場面の入口ページ: 続けて試聴はその場面の曲だけ
  if (PAGE !== 'home') { wireImgs(); return; }

  /* ================= トップページ ================= */
  const featured = SONGS.find(s => s.featured) || SONGS[0];

  // 並び: songs.js の順（色合いバランスで計算済み・注目曲は一覧の最後）。
  // Supabase の公開順（最後に取れた分を端末に覚えておく）が songs.js の並びより新しければ最初からそれで描く。
  // 編集モードの一時保存は ?edit の時だけ使う（編集した端末だけ並びが違って見える事故を防ぐ）
  const ORDER_KEY = 'toyo_grid_order_v2', PUB_KEY = 'toyo_pub_order';
  let order = SONGS.filter(s => s !== featured);
  const sortBy = keys => { const rank = k => { const i = keys.indexOf(k); return i === -1 ? 9999 : i; }; order.sort((a, b) => rank(a.key) - rank(b.key)); };
  const newerThanSongs = at => !(typeof ORDER_SET_AT !== 'undefined' && at && new Date(at) < new Date(ORDER_SET_AT));
  let pubCached = null;
  try { pubCached = JSON.parse(store.get(PUB_KEY) || 'null'); } catch (e) {}
  if (pubCached && Array.isArray(pubCached.keys) && newerThanSongs(pubCached.at)) sortBy(pubCached.keys);
  if (EDIT) {
    try { const saved = JSON.parse(store.get(ORDER_KEY) || 'null'); if (Array.isArray(saved) && saved.length) sortBy(saved); } catch (e) {}
  }
  const allSongs = () => [...order, featured];

  /* ---- ヒーロー: 時刻・映像・いまの1曲 ---- */
  const clock = $('#heroClock');
  const tick = () => {
    if (!clock) return;
    const d = new Date();
    const h = d.getHours(), live = h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night';
    const label = /[?&]moment=/.test(location.search) ? MOMENT : live;
    clock.textContent = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}  ${label.toUpperCase()}`;
  };
  tick(); setInterval(tick, 20000);

  const heroMedia = $('#heroMedia'), heroVideo = $('#heroVideo'), heroMotion = $('#heroMotion');
  const hv = MEDIA.hero && MEDIA.hero[MOMENT];
  const anyMotion = !reduce && !saveData && (hv || Object.keys(MEDIA.covers || {}).length);
  const setMotion = off => {                                  // 「映像の動きを止める」= ヒーローも動くジャケも全部（端末に覚える）
    motionOff = off;
    try { off ? localStorage.setItem('toyo_motion_off', '1') : localStorage.removeItem('toyo_motion_off'); } catch (e) {}
    if (heroMotion) heroMotion.setAttribute('aria-pressed', off ? 'true' : 'false');
    $$('video:not(.mv-video)').forEach(v => {
      if (off) { v.dataset.userPaused = '1'; v.pause(); }
      else { delete v.dataset.userPaused; if (vio) { vio.unobserve(v); vio.observe(v); } else v.play().catch(() => {}); }   // 画面外の動画まで再生しない
    });
    if (!off && heroVideo && hv && !heroVideo.src) startHero();
  };
  const startHero = () => {
    const portrait = matchMedia('(max-aspect-ratio: 4/5)').matches;
    const kind = portrait && hv.port !== false ? 'port' : 'land', base = `${ROOT}media/hero-${MOMENT}-${kind}`;
    // 画面の細かさが足りない時だけ大きい版（2880／1440）。遅い回線は今までの版・再生できない端末は今までの版へ戻す
    const box = heroMedia.getBoundingClientRect(), ar = kind === 'port' ? 9 / 16 : 16 / 9;
    const need = Math.max(box.width, box.height * ar) * (window.devicePixelRatio || 1);
    const big = hv.big && need > (kind === 'port' ? 1080 : 1920) && !slowNet;
    if (big) heroVideo.addEventListener('error', () => { heroVideo.src = `${base}.mp4`; heroVideo.play().catch(() => {}); }, { once: true });
    heroVideo.src = `${base}${big ? '-l' : ''}.mp4`;
    heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-on'), { once: true });
    heroVideo.play().catch(() => {});
    watchVideo(heroVideo);
  };
  if (heroMedia) {
    if (!hv) heroMedia.style.backgroundImage = `url(${art(featured, 1280)})`;   // 映像が無い時間帯は注目曲のジャケ（静止画は CSS が先に出す）
    if (hv && heroVideo && !reduce && !saveData && !motionOff) startHero();
    if (heroMotion && anyMotion) {
      heroMotion.hidden = false;
      heroMotion.setAttribute('aria-pressed', motionOff ? 'true' : 'false');
      heroMotion.addEventListener('click', () => setMotion(heroMotion.getAttribute('aria-pressed') !== 'true'));
    }
  }

  const nowPool = () => {
    const live = allSongs().filter(s => canPreview(s) && !waiting(s));
    const fit = live.filter(s => (s.time || []).includes(MOMENT));
    return fit.length ? fit : live.length ? live : allSongs().filter(canPreview);
  };
  const dayIndex = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  let nowSkip = 0, nowKey = '';
  // Toyo のおすすめ順位（rank・tracking/site/ranking.json）がある曲を先に順位順で出し、順位の無い曲は今までどおり日替わりで後ろに続ける。
  // 順位が1つも無ければ旧来の pool[(dayIndex + nowSkip) % n] と同じ結果になる（2026-09-27）
  const nowOrder = () => {
    const pool = nowPool();
    const ranked = pool.filter(s => s.rank).sort((x, y) => x.rank - y.rank);
    const rest = pool.filter(s => !s.rank), d = rest.length ? dayIndex % rest.length : 0;
    return [...ranked, ...rest.slice(d), ...rest.slice(0, d)];
  };
  function renderNow() {
    const el = $('#now'); if (!el) return;
    const pool = nowOrder(); if (!pool.length) { el.hidden = true; return; }
    const s = pool[nowSkip % pool.length]; nowKey = s.key;
    lists.hero = [s, ...pool.filter(x => x !== s)];
    el.innerHTML = `
      <img class="now-art" src="${art(s, 240)}" alt="" width="64" height="64">
      <div class="now-text">
        <div class="now-label">いまの時間（${MOMENT_JA[MOMENT]}）に合う1曲</div>
        <a class="now-title" href="${songHref(s)}" data-open="${s.key}">${esc(s.title)}</a>
        ${pool.length > 1 ? '<button class="now-shuffle" type="button" data-now-next>ほかの曲</button>' : ''}
      </div>
      <div class="now-actions">${playBtn(s, 'hero')}</div>`;
    syncPlay();
  }
  renderNow();
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-now-next]')) return;
    nowSkip++; renderNow();
    const b = $('[data-now-next]'); b && b.focus({ preventScroll: true });
  });

  /* ---- まずはこの3曲 ---- */
  // Toyo のおすすめ順位（rank）があれば、開くたびに「順位の高い曲ほど出やすい」重み付きで3曲を選び直す（2026-09-27 Toyo「コロコロ自動で変わる仕様がいい」）。
  // すぐ上に出ている「いまの時間の1曲」と MV 欄の曲は外す。戻るボタンで戻った時だけ前回と同じ3曲にする（曲ページから戻ったら入れ替わっている、を防ぐ）
  const PICKS_KEY = 'toyo_picks';
  const choosePicks = () => {
    const ranked = allSongs().filter(s => s.rank && canPreview(s) && !waiting(s)).sort((a, b) => a.rank - b.rank);
    if (ranked.length < 3) return null;
    const skip = new Set([nowKey, ...Object.keys(MVS)]);
    let pool = ranked.filter(s => !skip.has(s.key)); if (pool.length < 3) pool = ranked;
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (nav && nav.type === 'back_forward') {
      try { const got = (JSON.parse(sessionStorage.getItem(PICKS_KEY) || '[]') || []).map(k => pool.find(s => s.key === k)).filter(Boolean); if (got.length === 3) return got; } catch (e) {}
    }
    const out = [], left = pool.slice(), n = pool.length;
    while (out.length < 3 && left.length) {
      const w = left.map(s => (n + 1 - pool.indexOf(s)) ** 2); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;   // 重み＝(残り順位)²: 20曲なら 1位が約4割・10位が約1割・15位が4%ほど出る
      while (i < w.length - 1 && (r -= w[i]) > 0) i++;
      out.push(left.splice(i, 1)[0]);
    }
    out.sort((a, b) => a.rank - b.rank);
    try { sessionStorage.setItem(PICKS_KEY, JSON.stringify(out.map(s => s.key))); } catch (e) {}
    return out;
  };
  const picksEl = $('#picks');
  function renderPicks() {
    if (!picksEl) return;
    let picks = choosePicks() || SONGS.filter(s => s.pick).sort((a, b) => a.pick - b.pick).slice(0, 3);
    if (!picks.length) picks = [featured, ...order].slice(0, 3);
    lists.pick = picks;
    picksEl.innerHTML = picks.map((s, i) => `
      <article class="pick reveal" data-key="${s.key}">
        <a class="pick-open" href="${songHref(s)}" data-open="${s.key}" aria-label="${esc(s.title)} の詳細">
          <span class="pick-art">${imgTag(s, 640, '', '(max-width:760px) 78vw, 400px')}${motionCover(s)}${OPEN_MARK}</span>
        </a>
        <div class="pick-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</div>
        <h3 class="pick-title"><a href="${songHref(s)}" data-open="${s.key}">${esc(s.title)}</a></h3>
        <p class="pick-meta">${esc(moodOf(s))}</p>
        ${s.line ? `<p class="pick-line">${esc(s.line)}</p>` : ''}
        <div class="pick-actions">${playBtn(s, 'pick')}${svcMain(s, 'pick')}</div>
      </article>`).join('');
    wireImgs(picksEl);
    $$('.pick-art video', picksEl).forEach(watchVideo);
  }
  renderPicks();

  /* ---- MV（ヒーローのすぐ下の欄＋最初の画面の入口） ---- */
  (function renderMv() {
    const sec = $('#mv'), box = $('#mvList'), go = $('#heroMv');
    const list = SONGS.filter(s => MVS[s.key]);
    if (!sec || !box || !list.length) return;
    box.innerHTML = list.map((s, i) => `
      <article class="mv-item${i === 0 ? ' is-lead' : ''}">
        ${mvFrame(s, 'mv_section')}
        <div class="mv-meta">
          <h3 class="mv-title">${esc(s.title)}<span class="mv-kind">Music Video</span></h3>
          ${s.line ? `<p class="mv-line">${esc(s.line)}</p>` : ''}
          <div class="mv-actions">${svcMain(s, 'mv_section')}<a class="text-link" href="${songHref(s)}" data-open="${s.key}">歌詞・詳細 ›</a></div>
        </div>
      </article>`).join('');
    sec.hidden = false;
    $$('.mv-loop', box).forEach(watchVideo);
    if (go) {
      const s = list[0];
      go.innerHTML = `<button class="hero-mv" type="button" data-mv-go="${s.key}" aria-label="MUSIC VIDEO ${esc(s.title)}（音が出ます）"><span class="hero-mv-i">${ICON_PLAY}</span><span class="hero-mv-t"><span class="hero-mv-k">MUSIC VIDEO</span>${esc(s.title)}</span></button>`;
      go.hidden = false;
    }
  })();

  /* ---- 全曲（グリッド/リスト・シーンで絞り込み） ---- */
  const catalog = $('#catalog'), chips = $('#chips');
  const state = { scene: 'all', view: store.get('toyo_view') === 'list' ? 'list' : 'grid' };
  const cardHTML = (s, loc) => `
    <article class="card" data-key="${s.key}">
      <div class="card-art-wrap">
        <a class="card-open" href="${songHref(s)}" data-open="${s.key}" aria-label="${esc(s.title)} の詳細">
          <span class="card-art">${lazyImg(s, state.view === 'list' ? '56px' : GRID_SIZES)}${s.isNew ? '<span class="badge">NEW</span>' : ''}${OPEN_MARK}</span>
        </a>
        ${playBtn(s, loc)}
      </div>
      <a class="card-text" href="${songHref(s)}" data-open="${s.key}" tabindex="-1"><span class="card-title">${esc(s.title)}</span><span class="card-mood">${esc(moodOf(s))}</span><span class="card-more">歌詞・詳細<span aria-hidden="true"> ›</span></span></a>
    </article>`;
  const seen = new Set();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const k = en.target.dataset.key; if (!k || seen.has(k)) return;
    seen.add(k); io.unobserve(en.target);
    const s = byKey.get(k); dl({ event: 'song_view', song_title: s ? s.title : '', song_key: k, location: 'grid' });
  }), { threshold: 0.5 }) : null;

  /* 曲名でさがす。ひらがな・カタカナ・ローマ字・英題でも当たる（読みと英題は、入力欄に触れた時に henka/songs.json から読む） */
  const songQ = $('#songQ'), songQx = $('#songQx'), noHit = $('#noHit'), yomi = new Map();
  const KANA = Object.fromEntries('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu'.split(' ').map(x => [x[0], x.slice(1)]));
  const SMALL = { ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
  const plain = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヴ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s'’"“”!?.,、。・&\-〜~()「」]/g, '');
  /** かなをローマ字にし、長音と打ち方の違い（si と shi など）をそろえる */
  const sound = t => {
    let o = '', small = false;
    for (const c of plain(t)) {
      if (c === 'っ') { small = true; continue; }
      if (c === 'ー') continue;
      if (SMALL[c]) { o = o.replace(/[aiueo]$/, '') + (/(sh|ch|j)i$/.test(o) ? SMALL[c].slice(-1) : SMALL[c]); continue; }
      const r = KANA[c] || c; o += (small ? r[0] : '') + r; small = false;
    }
    return o.replace(/ou/g, 'o').replace(/([aiueo])\1+/g, '$1').replace(/(^|[^s])si/g, '$1shi').replace(/ti/g, 'chi').replace(/tu/g, 'tsu').replace(/(^|[^cs])hu/g, '$1fu');
  };
  function hit(s) {
    const q = songQ && !EDIT ? plain(songQ.value) : ''; if (!q) return true;
    const names = [s.title, ...(yomi.get(s.key) || [])].filter(Boolean);
    return names.some(t => plain(t).includes(q)) || (!/[一-龠]/.test(q) && sound(q) !== '' && names.some(t => sound(t).includes(sound(q))));
  }
  function searchSongs() {
    const q = songQ.value.trim(); songQx.hidden = !songQ.value;
    if (q && state.scene !== 'all') { state.scene = 'all'; renderChips(); chips.scrollLeft = 0; $$('[data-scene]').forEach(b => b.setAttribute('aria-pressed', 'false')); }   // さがす時は全曲から
    renderCatalog();
    const n = lists.grid.length, none = !!q && !n; noHit.hidden = !none;
    $('#songHits').textContent = q ? (n ? `${n}曲見つかりました` : '見つかりませんでした') : '';
    if (none) noHit.innerHTML = `「${esc(q)}」の曲は見つかりませんでした。<br><a class="text-link" href="${ROOT}">ひとこと打って、歌で返してもらう ›</a>`;
  }
  if (songQ && EDIT) $('#songSearch').hidden = true;
  else if (songQ) {
    let asked = false;
    songQ.addEventListener('focus', () => {
      if (asked) return; asked = true;
      fetch(`${ROOT}henka/songs.json`).then(r => r.json()).then(d => { d.songs.forEach(([k, , en, ro]) => yomi.set(k, [ro, en])); if (songQ.value) searchSongs(); }).catch(() => { asked = false; });
    });
    songQ.addEventListener('input', searchSongs);
    $('#songSearch').addEventListener('submit', e => { e.preventDefault(); songQ.blur(); });
    songQx.addEventListener('click', () => { songQ.value = ''; searchSongs(); songQ.focus(); });
  }

  function renderChips() {
    if (!chips) return;
    const keys = Object.keys(SCN);
    chips.innerHTML = [`<button class="chip" type="button" data-chip="all" aria-pressed="${state.scene === 'all'}">すべて</button>`]
      .concat(keys.map(k => `<button class="chip" type="button" data-chip="${k}" aria-pressed="${state.scene === k}">${esc(SCN[k].ja)}</button>`)).join('');
    const act = chips.querySelector('[aria-pressed="true"]');
    if (act && state.scene !== 'all') chips.scrollLeft = Math.max(0, act.offsetLeft - chips.offsetLeft - 16);   // 縦には動かさない
  }
  function renderCatalog() {
    if (!catalog) return;
    const list = allSongs().filter(s => (state.scene === 'all' || (s.scene || []).includes(state.scene)) && hit(s));
    lists.grid = list; lists.all = list;
    catalog.dataset.view = state.view;
    catalog.innerHTML = list.map(s => cardHTML(s, 'grid')).join('');
    const c = $('#allCount'); if (c) c.textContent = list.length;
    $$('.view-switch [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
    deferImgs(catalog);
    wireImgs(catalog);
    if (io) $$('.card', catalog).forEach(el => io.observe(el));
    syncPlay();
  }
  function setScene(k, fromTile) {
    state.scene = SCN[k] ? k : 'all';
    if (songQ) { songQ.value = ''; songQx.hidden = noHit.hidden = true; }   // 場面を選んだら、さがす文字は消す
    const hadFocus = chips && chips.contains(document.activeElement);
    renderChips(); renderCatalog();
    const chosen = chips && chips.querySelector(`[data-chip="${state.scene}"]`);
    if (chosen && (hadFocus || fromTile)) chosen.focus({ preventScroll: true });   // 作り直しでフォーカスが消えないように
    $$('[data-scene]').forEach(b => b.setAttribute('aria-pressed', b.dataset.scene === state.scene));
    if (state.scene !== 'all') dl({ event: 'scene_select', scene: state.scene, location: fromTile ? 'tiles' : 'chips' });
  }
  renderChips(); renderCatalog();
  document.addEventListener('click', e => {
    if (EDIT) return;                              // 並べ替え中は全曲表示のまま固定（絞り込んだ一部だけを公開しないように）
    const ch = e.target.closest('[data-chip]');
    if (ch) { setScene(ch.dataset.chip, false); return; }
    const vw = e.target.closest('.view-switch [data-view]');
    if (vw) { state.view = vw.dataset.view; store.set('toyo_view', state.view); renderCatalog(); return; }
    const pa = e.target.closest('[data-playall]');
    if (pa) { const l = (lists.grid || []).filter(canPreview); if (l.length) startQueue(l, l[0].key, 'playall', true); return; }
    const sc = e.target.closest('[data-scene]');
    if (sc) {
      setScene(sc.dataset.scene, true);
      const m = $('#music'); m && m.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  });

  /* ---- シーンで選ぶ ---- */
  const sceneGrid = $('#sceneGrid');
  if (sceneGrid) {
    const keys = Object.keys(SCN);
    if (!keys.length) { const sec = $('#scenes'); sec && (sec.hidden = true); }
    sceneGrid.innerHTML = keys.map(k => {
      const list = allSongs().filter(s => (s.scene || []).includes(k));
      const covers = list.filter(s => !s.isNew).slice(0, 3).concat(list.filter(s => s.isNew)).slice(0, 3);
      return `<button class="scene reveal" type="button" data-scene="${k}" aria-pressed="false">
          <span class="scene-covers" aria-hidden="true">${covers.map(s => imgTag(s, 240)).join('')}</span>
          <span class="scene-name">${esc(SCN[k].ja)}</span>
          <span class="scene-meta"><span class="en">${esc(SCN[k].en || k.toUpperCase())}</span><span>${list.length}曲</span></span>
        </button>`;
    }).join('');
    wireImgs(sceneGrid);
  }

  /* ---- 新曲（ゆっくり流れる帯・止められる・画面外では止まる） ---- */
  const newSec = $('#new'), rail = $('#rail'), railTrack = $('#railTrack'), railToggle = $('#railToggle');
  const newSongs = () => (typeof NEW_SONGS !== 'undefined' ? NEW_SONGS.map(k => byKey.get(k)).filter(Boolean) : order.filter(s => s.isNew));   // 新しい順
  let rebuildRail = null;
  if (rail && railTrack) {
    if (!newSongs().length) newSec && (newSec.hidden = true);
    const railCard = (s, dup) => `<a class="rail-card" href="${songHref(s)}" data-open="${s.key}" draggable="false"${dup ? ' tabindex="-1" aria-hidden="true"' : ` aria-label="${esc(s.title)} の詳細"`}>
        <span class="art"><img data-src="${art(s, 640)}" data-srcset="${srcset(s)}" sizes="(max-width:760px) 150px, 210px" alt="" decoding="async" onerror="this.onerror=null;this.removeAttribute('srcset');this.src='${artJpg(s)}'"><span class="badge">NEW</span>${OPEN_MARK}</span>
        <span class="t">${esc(s.title)}</span><span class="m">${esc(moodOf(s))}</span></a>`;
    let half = 0, paused = reduce, hold = false, pos = 0, visible = false, rafOn = false, railActive = false, written = -1, touching = false, resume;
    const measure = () => {                                     // 一周＝2周目の先頭カードの位置（余白・gap を含めて正確に）
      const n = railTrack.children.length / 2, c = railTrack.children;
      half = n && c[n] ? c[n].offsetLeft - c[0].offsetLeft : railTrack.scrollWidth / 2; kick();
    };
    const lazyRail = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return; const im = en.target; lazyRail.unobserve(im);
      if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute('data-src'); wireImgs(im.parentNode);
    }), { root: rail, rootMargin: '0px 400px' }) : null;
    const activate = () => {
      railActive = true;
      $$('img[data-src]', railTrack).forEach(im => { if (lazyRail) lazyRail.observe(im); else { if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; } });
    };
    const build = songs => {
      lists.rail = songs;
      const n = $('#newCount'); if (n) n.textContent = songs.length;
      railTrack.innerHTML = songs.map(s => railCard(s, false)).join('') + songs.map(s => railCard(s, true)).join('');
      measure(); if (railActive) activate();
    };
    // iOS は scrollLeft を整数に丸めるので、小数の位置を別に持つ（2026-06-17 の修正を継承）。
    // 整数の部分は scrollLeft、1px 未満の端数は帯の transform で足す。整数だけで動かすと 1コマごとに「1px 進む・止まる」が
    // 不規則に混ざり、揺れて見えた（2026-09-27 Toyo 指摘・120Hz の実測で 1,0,1,0,0…）。速さは時間で決める（旧: 1コマ 0.45px＝60Hz と 120Hz で倍違った）
    // 見えていて・止めていない時だけ毎フレーム動かす（それ以外はフレームの予約自体をしない）
    const RAIL_SPEED = 30, setFrac = f => { railTrack.style.transform = f ? `translate3d(${-f.toFixed(3)}px,0,0)` : ''; };
    let last = 0;
    const railTick = t => {
      if (!(half && visible && !paused)) { rafOn = false; return; }
      const dt = last ? Math.min(t - last, 50) : 0; last = t;
      if (!hold && !down) { pos += RAIL_SPEED * dt / 1000; if (pos >= half) pos -= half; written = Math.floor(pos); rail.scrollLeft = written; setFrac(pos - written); }
      requestAnimationFrame(railTick);
    };
    const kick = () => { if (!rafOn && half && visible && !paused) { rafOn = true; last = 0; requestAnimationFrame(railTick); } };
    const setPaused = p => {
      paused = p;
      if (railToggle) railToggle.setAttribute('aria-pressed', p ? 'true' : 'false');
      if (!p) { pos = rail.scrollLeft; setFrac(0); kick(); }
    };
    let down = false, sx = 0, sl = 0;
    build(newSongs());
    rebuildRail = () => build(newSongs());
    addEventListener('load', measure); addEventListener('resize', measure);
    setPaused(paused);
    railToggle && railToggle.addEventListener('click', () => setPaused(!paused));
    rail.addEventListener('mouseenter', () => (hold = true));
    rail.addEventListener('mouseleave', () => { hold = false; down = false; rail.classList.remove('dragging'); });
    rail.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hold = true; });
    rail.addEventListener('focusout', () => (hold = false));
    const release = () => { clearTimeout(resume); resume = setTimeout(() => { if (!touching) hold = false; }, 1800); };
    rail.addEventListener('touchstart', () => { touching = true; hold = true; clearTimeout(resume); }, { passive: true });
    rail.addEventListener('touchend', () => { touching = false; release(); }, { passive: true });
    rail.addEventListener('touchcancel', () => { touching = false; release(); }, { passive: true });
    rail.addEventListener('wheel', () => { hold = true; release(); }, { passive: true });
    rail.addEventListener('scroll', () => { if (rail.scrollLeft !== written) { pos = rail.scrollLeft; setFrac(0); hold = true; release(); } }, { passive: true });
    rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; railMoved = false; sx = e.clientX; sl = rail.scrollLeft; rail.classList.add('dragging'); });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) railMoved = true; rail.scrollLeft = sl - dx; });
    const up = () => { down = false; rail.classList.remove('dragging'); setTimeout(() => (railMoved = false), 0); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    rail.addEventListener('dragstart', e => e.preventDefault());
    if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
      visible = en.isIntersecting; if (visible && !railActive) activate(); if (visible) { pos = rail.scrollLeft; setFrac(0); kick(); }
    }, { rootMargin: '600px 0px' }).observe(rail);
    else { visible = true; activate(); kick(); }
  }

  ['picks', 'chips', 'rail'].forEach(id => { const box = $('#' + id); box && box.addEventListener('focusin', e => { if (e.target !== box) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); });

  /* ---- URL が #song=<key> ならその曲のシートを開く（共有されたリンクから来た人） ---- */
  const hashKey = (location.hash.match(/^#song=([a-z0-9]+)$/) || [])[1];
  if (hashKey && byKey.has(hashKey)) openSheet(hashKey, true);

  /* ---- 公開並び順（Supabase・編集モードの「全公開する」）。songs.js の並び（ORDER_SET_AT）より新しい時だけ使う ---- */
  const SB_URL = 'https://lvminivpfztbvaepjqlz.supabase.co';
  const SB_KEY = 'sb_publishable_9DdJC8RwquEvqlgsQuriug_0ypS2exk';   // 公開して安全な読み取り用キー（書き込みは合言葉が必要）
  (async function applyPublishedOrder() {
    let rows;
    try {
      const res = await fetch(`${SB_URL}/rest/v1/grid_order?id=eq.1&select=order_keys,updated_at`, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
      if (!res.ok) return; rows = await res.json();
    } catch (e) { return; }
    const row = rows && rows[0]; const keys = row && row.order_keys;
    if (!Array.isArray(keys) || !keys.length || !newerThanSongs(row.updated_at)) { store.del(PUB_KEY); return; }
    const same = pubCached && JSON.stringify(pubCached.keys) === JSON.stringify(keys);
    store.set(PUB_KEY, JSON.stringify({ keys, at: row.updated_at }));
    if (same) return;                             // 最初から同じ並びで描いている＝描き直さない（並びの入れ替わり・画像の点滅を防ぐ）
    if (EDIT && store.get(ORDER_KEY)) return;     // 編集中の一時保存があればそれを優先
    sortBy(keys);
    renderCatalog(); rebuildRail && rebuildRail();
  })();

  /* ---- 並び替え編集（秘密URL ?edit=toyomaru-king のときだけ） ---- */
  if (EDIT) {
    body.classList.add('editing');
    state.scene = 'all'; state.view = 'grid'; renderChips(); renderCatalog();
    const bar2 = $('#editBar'); if (bar2) bar2.hidden = false;
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/sortablejs@1.15.2/Sortable.min.js';
    sc.onload = () => Sortable.create(catalog, {
      animation: 180, ghostClass: 'sortable-ghost', filter: '.card:last-child',
      onEnd: () => store.set(ORDER_KEY, JSON.stringify($$('.card', catalog).map(c => c.dataset.key))),
    });
    document.head.appendChild(sc);
    const keysNow = () => $$('.card', catalog).map(c => c.dataset.key);
    const fullOrder = () => { const k = keysNow(); return k.length === order.length ? k : null; };   // 全曲が並んでいる時だけ送る
    const copyBtn = $('#ebCopy'), resetBtn = $('#ebReset'), publishBtn = $('#ebPublish');
    copyBtn && copyBtn.addEventListener('click', async () => {
      const text = JSON.stringify(keysNow());
      try { await navigator.clipboard.writeText(text); copyBtn.textContent = 'コピーしました ✓'; }
      catch (e) { prompt('この順番をコピーして送ってください:', text); }
      setTimeout(() => (copyBtn.textContent = '順番をコピー'), 1800);
    });
    resetBtn && resetBtn.addEventListener('click', () => { store.del(ORDER_KEY); location.reload(); });
    publishBtn && publishBtn.addEventListener('click', async () => {
      if (!fullOrder()) { alert('全曲が並んでいる状態で公開してください（絞り込みを外す）'); return; }
      const pass = prompt('全公開用の合言葉を入力（この順番が全員の画面に反映されます）:');
      if (!pass) return;
      publishBtn.disabled = true; publishBtn.textContent = '公開中…';
      try {
        const res = await fetch(`${SB_URL}/rest/v1/rpc/publish_order`, {
          method: 'POST',
          headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_order: fullOrder(), p_pass: pass }),
        });
        if (res.ok) { publishBtn.textContent = '全公開しました ✓'; store.del(ORDER_KEY); }
        else {
          let msg = ''; try { msg = (await res.json()).message || ''; } catch (e) {}
          publishBtn.textContent = /unauthorized/i.test(msg) ? '合言葉が違います' : '公開に失敗';
        }
      } catch (e) { publishBtn.textContent = 'ネットワークエラー'; }
      finally { setTimeout(() => { publishBtn.disabled = false; publishBtn.textContent = '全公開する'; }, 2200); }
    });
  }

  wireImgs();
})();
