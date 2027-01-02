/* 返歌 — ひとことに、歌で返すサイト（Toyo）
 * 1) 全曲のジャケットの粒でできた波（入口）
 * 2) 打った言葉の意味に近い曲だけが光る（端末の中だけで計算・どこにも送らない）
 * 3) 波が崩れて写真の中に入り、返事の行から歌声が流れる。歌詞は写真の奥行きの中に立つ
 * 曲ごとの部品は scripts/henka_assets.py、頭脳は scripts/henka_brain.py が作る。
 */
const $ = s => document.querySelector(s), root = document.documentElement, Q = new URLSearchParams(location.search);
const BASE = new URL('.', import.meta.url).href, UP = new URL('..', import.meta.url).href; // 部品の置き場（henka/）と、サイトの一番上。ページがどこにあっても同じ物を読む
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const T = {
  ja: { h: ['ひとこと、ください。', '歌で返します。'], ph: 'いま、言えずにいること', go: '聴く', byname: '曲名でも返します。', wait: '歌を探しています', words: '言葉で、ひとことください', re: 'もう一度聴く', all: n => `全${n}曲`, other: 'ほかの歌で返して', again: 'もうひとこと', send: 'この歌を贈る', sp: 'つづきを Spotify で聴く', ly: '歌詞',
    end: 'つづきは、　曲の中に。', chips: ['なんか疲れた', '会いたい', 'やってやる'], gift: '誰かから、\n歌が届いています。', giftB: '聴く', said: t => `「${t}」へ`, copied: 'リンクをコピーしました', share: t => `この歌を、あなたに。「${t}」`, fail: '音が読み込めませんでした。電波のいい所でもう一度どうぞ',
    ct: 'ここでは、歌を返すのをやめておきます。', cp: 'ひとりで抱えなくていいことです。いま、話を聞いてくれる人がいます。', cx: '閉じる', pause: 'とめる', play: '流す',
    cl: [['tel:0120061338', '#いのちSOS（24時間・無料）', '0120-061-338'], ['tel:0120279338', 'よりそいホットライン（24時間・無料）', '0120-279-338'], ['https://www.mhlw.go.jp/mamorouyokokoro/', '電話のほか、SNS で話せる窓口（厚生労働省）', 'まもろうよ こころ']] },
  en: { h: ['Say one thing.', 'I’ll sing it back.'], ph: 'the thing you can’t say', go: 'Listen', title: 'Toyo — Say one thing. I’ll sing it back.', byname: 'Song titles work too.', wait: 'Finding your song…', words: 'Say it in words, please', re: 'Listen again', all: n => `All ${n} songs`, other: 'Another song', again: 'Ask again', send: 'Send to a friend', sp: 'Hear the rest on Spotify', ly: 'Lyrics',
    end: 'The rest is in the song.', chips: ['I’m so tired', 'I miss you', 'watch me'], gift: 'Someone sent you a song.', giftB: 'Listen', said: t => `“${t}”`, copied: 'Link copied', share: t => `This song is for you: ${t}`, fail: 'The audio didn’t load. Please try again on a better connection.',
    ct: 'I won’t answer this one with a song.', cp: 'You don’t have to carry this alone. There are people who will listen, right now.', cx: 'Close', pause: 'Pause', play: 'Play',
    cl: [['https://findahelpline.com/', 'Free helplines in your country', 'findahelpline.com'], ['tel:0120279338', 'In Japan: Yorisoi Hotline (24h, free, foreign languages)', '0120-279-338']] },
};
let kept = ''; try { kept = sessionStorage.getItem('henka_lang') || ''; } catch { }
let L = Q.get('lang') || kept || ((navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en'); if (!T[L]) L = 'en';
if (!Q.has('lang') && /bot|crawl|Google-InspectionTool/i.test(navigator.userAgent)) L = 'ja'; // 検索の読み取り機は英語設定で来る。トップは日本語の題で載せたいので、書いてある日本語のまま見せる（英語は en/ が受け持つ）
const track = (event, o = {}) => { (window.dataLayer = window.dataLayer || []).push({ event, song_title: undefined, song_key: undefined, platform: undefined, location: 'henka', cta: undefined, scene: undefined, player: undefined, ...o }); };

/* ───────── 言葉 ───────── */
const COUNT = $('#all').textContent.match(/\d+/)?.[0] || ''; // 曲数は build_site.mjs がページに書く
const TITLE = document.title; let mine = false; // mine = 自分で聴いた歌の開き直し（贈られた歌ではない）
function words() {
  const t = T[L]; root.lang = L; document.title = t.title || TITLE; $('#byname').textContent = t.byname;
  $('#h1').innerHTML = t.h.map(x => `<span>${x}</span>`).join(''); $('#w').placeholder = t.ph; $('#wl').textContent = t.ph; $('#go').textContent = t.go;
  $('#all').textContent = t.all(COUNT); $('#all').href = UP + (L === 'ja' ? 'music/#music' : 'en/'); $('#lang').textContent = L === 'ja' ? 'English' : '日本語'; $('#lang').lang = L === 'ja' ? 'en' : 'ja';
  $('#other').textContent = t.other; $('#again').textContent = t.again; $('#send').textContent = t.send; $('#sp').textContent = t.sp; $('#ly').textContent = t.ly; $('#giftT').textContent = mine ? '' : t.gift; $('#giftB').textContent = mine ? t.re : t.giftB;
  $('#chips').replaceChildren(...t.chips.map(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => { $('#w').value = c; submit('chip'); }; return b; }));
  if (cur) label();
}
$('#lang').onclick = () => { L = L === 'ja' ? 'en' : 'ja'; try { sessionStorage.setItem('henka_lang', L); } catch { } words(); };

/** 読み込み。電波が切れた時も含めて3回まで試す */
async function get(u, as = 'json') { for (let i = 0; ; i++) try { const r = await fetch(BASE + u, { signal: AbortSignal.timeout?.(20000) }); if (!r.ok) throw Error(r.status + ' ' + u); return await r[as](); } catch (e) { if (i > 1) throw e; await new Promise(ok => setTimeout(ok, 600 * (i + 1))); } }

/* ───────── 頭脳（henka_brain.py の feats・fnv と同じ切り方） ───────── */
let brain = null;
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
function feats(t) {
  t = t.normalize('NFKC').toLowerCase().replace(/’/g, "'");
  const out = t.includes('?') ? ['?'] : [], ws = t.match(/[a-z0-9']+/g) || [];
  for (const r of t.replace(/[a-z0-9']+/g, ' ').split(/[\p{P}\p{S}\p{Z}\p{C}]+/u)) {
    if (!r) continue; const s = '^' + r + '$';
    for (let n = 1; n < 5; n++) for (let i = 0; i + n <= s.length; i++) { const g = s.slice(i, i + n); if (g !== '^' && g !== '$') out.push(g); }
  }
  ws.forEach((w, i) => { out.push('w' + w); const s = '<' + w + '>'; for (const n of [3, 4]) for (let j = 0; j + n <= s.length; j++) out.push('t' + s.slice(j, j + n)); if (i) out.push('b' + ws[i - 1] + ' ' + w); });
  return out;
}
/** かな・カタカナで打った気持ちの言葉を、頭脳が覚えている書き方にそろえる。計算の時だけ使う（画面の言葉と重い言葉の見張りは打ったまま。曲名は打ったままで探し、無ければこちらでも探す） */
const FEEL = /^(つかれ|つら[いく]|むかつ|さ[びみ]し|あいた|ねむ|なきた|しんど|すき|きらい|だる|うざ|こわ|かなし|くるし|うれし)/;
function plain(t) {
  t = t.normalize('NFKC').trim(); if (/^[ァ-ヶー]+$/.test(t)) { const h = t.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)); if (FEEL.test(h)) t = h; }
  return t.replace(/ムカつ/g, 'むかつ').replace(/(^|なんか|ほんと|まじ|めっちゃ|ちょっと|すごく|とても|もう|[はもにで\s、。!?])つかれ(?=[たてるちすま]|$)/g, '$1疲れ') // 「嘘つかれた」「ため息をつかれた」は変えない
    .replace(/(^|[はもにで\s、。!?])さ[びみ]し(?=[いくかさげ]|$)/g, '$1寂し').replace(/淋し/g, '寂し').replace(/逢い/g, '会い').replace(/(^|[^きぎしじちりいみびえけげせねべめれ])あいた(?=い|くて|くな|かった)/g, '$1会いた') // 「つきあいたい」「口があいた」は変えない
    .replace(/ねむ(?=[いくたれ])/g, '眠').replace(/(^|[^ん])なきた(?=[いく])/g, '$1泣きた').replace(/辛(?=[いくか])(?!い(もの|物|の[がをはも]|ラーメン|カレー|料理|食))/g, 'つら');
}
async function loadBrain() {
  const [j, b] = await Promise.all([get('brain.json'), get('brain.bin', 'arrayBuffer')]);
  const a = new Int8Array(b); brain = { ...j, W: a.subarray(0, j.B * j.D), K: a.subarray(j.B * j.D) };
  for (const [k, i, at] of j.reply) meta[k + i] = at;
}
/** 一言 → 返事の候補を近い順に [{k,i,s}] */
function think(t) {
  if (!brain) return null;
  const { B, D, W, K, q, own, reply, n } = brain, v = new Float32Array(D), p = plain(t), f = feats(p); if (!f.length) return null;
  for (const g of f) { const o = fnv(g) % B * D; for (let d = 0; d < D; d++) v[d] += W[o + d] * q[d]; }
  let m = 0; for (const x of v) m += x * x; m = Math.sqrt(m) || 1;
  const best = new Float32Array(reply.length).fill(-1);
  for (let r = 0; r < n; r++) { let s = 0; const o = r * D; for (let d = 0; d < D; d++) s += v[d] * K[o + d]; s /= m * 127; if (s > best[own[r]]) best[own[r]] = s; }
  const me = named(t) || named(p), out = reply.map(([k, i], x) => ({ k, i, s: best[x] + (k === me ? 2 : 0) })); if (me && !reply.some(r => r[0] === me)) out.push({ k: me, i: 0, s: 3 }); // 試聴に歌詞の行が無い曲は、頭から流す
  return out.sort((a, b) => b.s - a.s);
}
/** 曲名（日本語・ローマ字・英題）をそのまま打った人には、その曲を返す。「Toyo 曲名」の形も同じ */
const bare = s => (s || '').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\p{C}]+/gu, '');
/** かなだけで打った曲名（せいかつこん・ほーむのかぜ）も、ローマ字の読みと音で照らす。音が丸ごと同じ時だけ（一覧の検索 app.js の sound と同じ変換＋助詞の は・へ・を） */
const KANA = Object.fromEntries('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu'.split(' ').map(x => [x[0], x.slice(1)]));
const YOON = { ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
function sound(t) {
  let o = '', small = false;
  for (const c of bare(t).replace(/[ァ-ヴ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))) {
    if (c === 'っ') { small = true; continue; } if (c === 'ー') continue;
    if (YOON[c]) { o = o.replace(/[aiueo]$/, '') + (/(sh|ch|j)i$/.test(o) ? YOON[c].slice(-1) : YOON[c]); continue; }
    const r = KANA[c] || c; o += (small ? r[0] : '') + r; small = false;
  }
  return o.replace(/ha/g, 'wa').replace(/he/g, 'e').replace(/wo/g, 'o').replace(/ou/g, 'o').replace(/([aiueo])\1+/g, '$1');
}
const byKana = v => { if (!/^[ぁ-ゖァ-ヶー]{3,}$/.test(v)) return; const q = sound(v); return list.find(s => [s[1], s[3]].some(x => x && sound(x) === q)); };
function named(t) { const v = bare(t), w = v.replace(/^toyo|toyo$/g, ''); return (list.find(s => [s[1], s[2], s[3]].some(x => x && (bare(x) === v || bare(x) === w))) || byKana(w))?.[0]; }
/** 最初に並ぶ3つの言葉（日英）の返事。頭脳が届くのを待たずに返せるよう、曲と行を決めておく。行の番号は試聴を切り直すと変わるので、歌詞の文から探す */
const FIRST = [
  { w: ['なんか疲れた', 'I’m so tired'], a: [['meitei', '今日も生き延びた'], ['jihanki', '温かい缶コーヒーを開けたら'], ['shinpai', '「ちゃんと寝てる？」と聞かれた']] },
  { w: ['会いたい', 'I miss you'], a: [['lostfound', '君を探してる'], ['samenight', '同じ月を見てる'], ['garasu', '「会いたい」って言葉だけが']] },
  { w: ['やってやる', 'watch me'], a: [['uramu', '絶対に成功する　根拠はなくても'], ['alwaysback', 'ZeroからOneじゃなくMinusからだ'], ['nocrown', '口だけの俺が　ここから黙らせる']] },
];
const quick = v => { const b = bare(v); return b && FIRST.find(f => f.w.some(x => bare(x) === b)); };
const learn = f => f.p = f.p || Promise.all(f.a.map(async ([k, t]) => { const { lines } = await get(`s/${k}.json`), i = lines.findIndex(l => bare(l[0]) === bare(t)); if (i < 0) return null; meta[k + i] = lines[i][1]; return { k, i, s: 1 }; })).then(a => { f.r = a.filter(Boolean); }, () => { f.p = null; });
/** 決めてある返事を先に、残りは頭脳の順で */
function rank(v) { const a = quick(v)?.r || [], o = [...a, ...(think(v) || []).filter(x => !a.some(y => y.k === x.k))]; return o.length ? o : null; }
const HEAVY = /死にたい|しにたい|シニタイ|死にて[えぇー]|しにて[えぇ]|[死し]にたく(なる|なっ|て)|死んだら楽|死のう|死んでしまいたい|(死|し)んじゃいたい|(死|し)んだ(ほう|方)が(まし|マシ|いい|良い|よい|楽|らく)|(命|いのち)(を?[絶断]|をた[ちつ])|(生|い)きて(い)?ても(仕方|しかた|しょうが|意味|いみ)|(生|産|う)まれて(こ|来)な(ければ|きゃ|かったら)|消えたい|きえたい|消えてしまいたい|(消|き)えちゃいたい|(消|き)えて(な|無)くなりたい|(居|い)なく(なってしまい|なっちゃい|なり)たい|オーバードーズ|\bOD\s*(したい|する|した|して)|自殺|自傷|リスカ|リストカット|生き(たくない|て(い)?たくない|る価値|てる価値|るの(が|も|に)?(つら|辛|しんど|疲れ|嫌|いや|やめ)|ることに疲れ|てる意味|る意味)|飛び降り|首(を)?(吊|つ)|全部終わりにしたい|人生(を)?終わ(り|ら)|殺(して|したい|す)|suicid|kill (myself|me)|want to die|wanna die|end my life|end it all|self.?harm|(hurt|cut) myself|(don'?t|do not) want to (live|be here|exist|be alive|wake up)|no reason to live|wish i (was|were) (dead|never born)|better off (dead|without me)/i;

/* ───────── 曲 ───────── */
let list = [], cur = null, line0 = 0, asked = '', ranked = [], used = [];
const cache = new Map();
const img = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = ng; i.src = new URL(src, BASE).href; });
function song(k) {
  if (!cache.has(k)) cache.set(k, (async () => {
    const face = new FontFace('S-' + k, `url(${BASE}f/${k}.woff2)`, { weight: '800' }); document.fonts.add(face);
    const [d, c, z] = await Promise.all([get(`s/${k}.json`), img(`../covers/${k}-1280.webp`), img(`d/${k}.webp`), face.load().catch(() => 0)]);
    const e = atob(d.env), n = d.n; d.low = new Uint8Array(n); d.mid = new Uint8Array(n); for (let i = 0; i < n; i++) { d.low[i] = e.charCodeAt(i); d.mid[i] = e.charCodeAt(n + i); }
    d.cover = c; d.depthImg = z; d.depth = grid(z, 48); const g = grid(c, 24); d.lum = g.reduce((a, b) => a + b, 0) / g.length / 255; return d;
  })().catch(e => { cache.delete(k); throw e; }));
  return cache.get(k);
}
function grid(im, n) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n); const p = x.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) o[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11; return o; }

/* ───────── 音 ───────── */
const au = new Audio(); au.preload = 'auto'; au.playsInline = true; let auKey = '', want = 0;
function cue(k, at) { want = at; if (auKey !== k) { auKey = k; au.src = `${UP}audio/${k}.m4a#t=${at.toFixed(2)}`; } if (au.readyState > 0) seek(); }
function seek() { if (want >= 0 && Math.abs(au.currentTime - want) > .35) try { au.currentTime = want; } catch { } want = -1; }
au.addEventListener('loadedmetadata', seek);
au.addEventListener('ended', () => { $('#pp').classList.add('off'); if (cur) setLine({ ...cur, lines: { [-2]: [T[L].end, 0, .01, ''] } }, -2); });
au.addEventListener('pause', () => { $('#pp').classList.add('off'); $('#pp').ariaLabel = T[L].play; }); au.addEventListener('play', () => { $('#pp').classList.remove('off'); $('#pp').ariaLabel = T[L].pause; });
au.addEventListener('error', () => { if (root.dataset.s === 'reply') toast(T[L].fail); });
$('#pp').onclick = () => { if (!au.paused) return au.pause(); if (au.ended || au.currentTime >= 29.8) au.currentTime = Math.max(0, line0 - 1); au.play().catch(() => 0); };

/* ───────── 描く ───────── */
const cv = $('#gl'), gl = cv.getContext('webgl2', { antialias: devicePixelRatio < 2, alpha: false, powerPreference: 'high-performance' }); // ふちのギザギザ取りは、細かい画面では要らない
const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform float uT,uLow,uMid,uS,uAmp,uSolid;uniform vec2 uPan;uniform mat4 uVP;uniform sampler2D uCov,uDep;
const vec3 O=vec3(0.,2.2,-1.);
vec3 photo(vec2 u,float d){float z=(d-.35)*uAmp;return O+vec3(vec2((u.x-.5)*uS-uPan.x,(.5-u.y)*uS-uPan.y)*(5.-z)/5.,z*(1.+.16*uLow));}
uint H(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float F(uint x){return float(x>>8)/16777216.;}
`;
/** 波の形と、写真の面が張ってある割合（1=写真・0=粒だけ。波の先へ行くほど粒にほどける） */
const WAVE = `
vec3 wave(float x,float s,float hw,out vec3 n){
  float side=smoothstep(.72,-.78,x/hw),sf=.34,R=mix(2.1,4.5,side),th=mix(.55,3.85,side);vec3 p;
  if(s<sf){p=vec3(x,0.,mix(5.6,-3.2,s/sf));n=vec3(0,1,0);}
  else{float a=(s-sf)/(1.-sf)*th,r=R*(1.-.085*a);p=vec3(x+a*a*.13*side,R-r*cos(a),-3.2-r*sin(a));n=normalize(vec3(0,cos(a),sin(a)));}
  float u=.2*sin(x*.8+uT*.55+s*6.)+.13*sin(x*1.9-uT*.8+s*13.)+.05*sin(x*4.3+uT*1.3-s*21.);
  float d=distance(p.xz,vec2(0.,4.6));u+=.5*exp(-pow((d-uRip*7.5)*1.1,2.))*exp(-uRip*1.1);
  return p+n*u;}
float skin(float s){return (1.-smoothstep(.74,.93,s))*(1.-smoothstep(0.,.12,uM));}
vec3 tone(vec3 c,vec3 w,float s){return pow(c,vec3(1.08))*1.42*exp(-max(0.,length(vec3(1.,1.6,6.)-w)-5.)*.035)*mix(.16,1.,smoothstep(.06,.42,s));}
`;
const PV = COMMON + `
uniform uint uCnt;uniform float uM,uPx,uFocus,uRip,uN,uMax,uTS;uniform vec2 uG,uAt;uniform float uA[5];uniform vec4 uSpot[5];uniform int uTop[5];uniform vec3 uEye;uniform sampler2D uAtl,uAtd;out vec3 vC;
${WAVE}void main(){
  uint id=uint(gl_VertexID),C=uint(uG.x),tn=uint(uG.x*uG.y),tl=id%tn,k=id/tn;
  float r1=F(H(id+1u)),r2=F(H(id*3u+7u)),r3=F(H(id*5u+11u)),r4=F(H(id*7u+13u));
  vec2 tu=vec2(F(k*3242174889u+H(tl)),F(k*2447445414u+H(tl+977u)));
  uint sg=tl%uCnt;float a=0.,hw=uG.x*uTS*.5;vec2 t0=tu;int si=-1;
  if(r3<.34){si=r3<.17?0:1+int(floor((r3-.17)/.0425));si=min(si,4);a=uA[si];}
  float s=fract((float(tl/C)+tu.y)/uG.y+uT*.0035),x=((float(tl%C)+tu.x)/uG.x-.5)*2.*hw;
  vec2 au=(vec2(float(sg%uint(uAt.x)),float(sg/uint(uAt.x)))+clamp(vec2(t0.x,1.-t0.y),.012,.988))/uAt;
  vec3 c=textureLod(uAtl,au,0.).rgb;float rel=textureLod(uAtd,au,0.).r;
  vec3 n,w=wave(x,s,hw,n);
  w+=n*(rel-.3)*mix(.1,.62,smoothstep(.8,.97,s))*uTS/1.5;
  float cr=smoothstep(.86,1.,s)*step(r1,.5),f=fract(uT*.11+r2);
  w+=cr*vec3((r3-.5)*1.6+f*.9,-f*f*3.4+f*.9*r4,f*3.2);
  float hid=step(r2,skin(s+.13)*1.001); // 粒は、写真がほどける手前から重ねておく（境目に穴を見せない）
  c=tone(c,w,s);
  c=mix(c,vec3(.96,.94,.89),cr*.75*(1.-f));
  c*=mix(1.,.26,uFocus);
  if(a>.002){float k=smoothstep(r4*.45,r4*.45+.55,a);vec2 q=vec2(F(id*3242174889u+77u),F(id*2447445414u+77u));uint g=uint(uTop[si]);
    vec2 qa=(vec2(float(g%uint(uAt.x)),float(g/uint(uAt.x)))+clamp(q,.012,.988))/uAt;float qd=textureLod(uAtd,qa,0.).r;
    vec3 ce=uSpot[si].xyz,fw=normalize(uEye-ce),rt=normalize(cross(vec3(0,1,0),fw)),up=cross(fw,rt);float sz0=uSpot[si].w;
    vec3 bp=ce+(rt*(q.x-.5)+up*(.5-q.y))*sz0+fw*(qd-.4)*sz0*.34+vec3(0,.05*sin(uT*.9+float(si)*2.),0);
    vec3 md=mix(w,bp,k)+(1.-k)*k*2.4*vec3((r1-.5)*1.4,.8,1.4);w=md;c=mix(c,textureLod(uAtl,qa,0.).rgb*1.04,k);hid=step(r1,smoothstep(.8,.97,a)*(1.-smoothstep(0.,.1,uM))*1.001);a=k;}else a=0.;
  vec2 pu=vec2((float(tl%C)+t0.x)/uG.x,1.-fract((float(tl/C)+t0.y)/uG.y+uT*.0035));float d=textureLod(uDep,pu,0.).r;
  vec3 ph=photo(pu,d);float dust=step(r1,.006);
  ph+=dust*vec3(sin(uT*.21+r2*40.),cos(uT*.17+r3*40.),0.)*.35+dust*vec3(0,0,r4*2.6+uMid*.25);
  float dl=.3*pu.y+.14*pu.x+.08*r2,e=smoothstep(dl,dl+.47,uM);
  vec3 ct=mix(w,ph,.55)+vec3((r3-.5)*.9,1.5+.8*sin(pu.x*5.+uT)+(r4-.5)*.7,2.5+(r2-.5)*1.1+.6*cos(pu.x*7.));
  vec3 p=mix(mix(w,ct,e),mix(ct,ph,e),e);
  float swirl=sin(3.1416*e);p+=swirl*.2*vec3(sin(p.y*2.1+uT+r1*6.),cos(p.x*1.9-uT*.8+r2*6.),sin(p.x*1.3+p.y));
  c=mix(c,mix(textureLod(uCov,pu,0.).rgb*.8,vec3(.96,.93,.86)*(.45+.55*r3),dust*.8),smoothstep(.3,.8,e));
  float ds=mix(1.,.55,dust),sz=ds*mix(uTS/sqrt(uN/(uG.x*uG.y))*1.36,uS/sqrt(uN)*1.34,e);
  sz*=mix(1.,.62,cr)*1.;if(a>0.&&si>=0)sz*=mix(1.,uSpot[si].w/sqrt(uN*(si==0?.17:.0425))/(uTS/sqrt(uN/(uG.x*uG.y)))*1.12,a*(1.-e));sz*=mix(1.,mix(1.-uSolid,.8,dust),step(.999,uM));
  gl_Position=uVP*vec4(p,1.);
  float px=uPx*sz/gl_Position.w;vC=c;
  if(px<.35||gl_Position.w<.05||hid>.5){gl_Position=vec4(2.,2.,2.,1.);px=1.;}
  gl_PointSize=clamp(px,1.,mix(uMax*.62,uMax,e));}`;
const PF = `#version 300 es
precision highp float;in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q);if(r>.25)discard;o=vec4(vC*(1.08-.9*r),1.);}`;
/** 波に張る写真の面。粒だけだと穴が空いて粗く見えるので、下に本物の写真を敷く。1枚=1つの四角で、行は粒と同じ速さで流れる */
const SV = COMMON + `
in vec2 aU;uniform float uM,uRip,uTS;uniform vec2 uG,uAt;uniform uint uCnt;uniform sampler2D uAtl,uAtd;out vec2 vA,vU;out vec3 vW;out float vS;flat out uint vT;
${WAVE}
void main(){
  uint C=uint(uG.x),R=uint(uG.y),id=uint(gl_InstanceID);float go=uT*.0035*uG.y,sl=float(id/C)-1.;
  uint col=id%C,row=uint(mod(sl-floor(go),uG.y)+.5)%R,sg=(row*C+col)%uCnt;vT=row*C+col;vU=aU;
  float hw=uG.x*uTS*.5,s=(sl+fract(go)+aU.y)/uG.y,x=((float(col)+aU.x)/uG.x-.5)*2.*hw;vS=s;
  vA=(vec2(float(sg%uint(uAt.x)),float(sg/uint(uAt.x)))+clamp(vec2(aU.x,1.-aU.y),.014,.986))/uAt;
  vec2 b=smoothstep(vec2(0.),vec2(.12),aU)*smoothstep(vec2(0.),vec2(.12),1.-aU);vec3 n,w=wave(x,s,hw,n);
  w+=n*(textureLod(uAtd,vA,0.).r-.3)*.1*b.x*b.y*uTS/1.5;vW=w;gl_Position=uVP*vec4(w,1.);}`;
const SF = COMMON + `
uniform float uM,uRip,uFocus;uniform sampler2D uAtl;in vec2 vA,vU;in vec3 vW;in float vS;flat in uint vT;out vec4 o;
${WAVE}
void main(){uvec2 g=uvec2(vU*96.);if(vS<0.||F(H(g.x+g.y*4099u+vT*65537u))>skin(vS)*1.001)discard;
  o=vec4(tone(texture(uAtl,vA).rgb,vW,vS)*mix(1.,.26,uFocus),1.);}`;
/** 打った言葉に合う5枚。粒が集まり切ったら、本物の写真に替わる */
const QV = COMMON + `
in vec2 aU;uniform vec2 uAt;uniform float uA[5];uniform vec4 uSpot[5];uniform int uTop[5];uniform vec3 uEye;uniform sampler2D uAtd;out vec2 vA,vU;flat out float vOn;flat out int vI;
void main(){int i=gl_InstanceID;uint g=uint(uTop[i]);vI=i;vU=aU;vOn=smoothstep(.8,.97,uA[i]);
  vA=(vec2(float(g%uint(uAt.x)),float(g/uint(uAt.x)))+clamp(aU,.014,.986))/uAt;
  vec2 b=smoothstep(vec2(0.),vec2(.14),aU)*smoothstep(vec2(0.),vec2(.14),1.-aU);float z=uSpot[i].w,d=mix(.4,textureLod(uAtd,vA,0.).r,b.x*b.y);
  vec3 ce=uSpot[i].xyz,fw=normalize(uEye-ce),rt=normalize(cross(vec3(0,1,0),fw)),up=cross(fw,rt);
  gl_Position=uVP*vec4(ce+(rt*(aU.x-.5)+up*(.5-aU.y))*z+fw*(d-.4)*z*.2+vec3(0,.05*sin(uT*.9+float(i)*2.),0),1.);}`;
const QF = COMMON + `
uniform float uM,uHiOn;uniform sampler2D uAtl,uHi;in vec2 vA,vU;flat in float vOn;flat in int vI;out vec4 o;
void main(){uvec2 g=uvec2(vU*220.);if(F(H(g.x+g.y*4099u+uint(vI)*65537u))>vOn*(1.-smoothstep(0.,.1,uM))*1.001||vOn<=0.)discard;
  vec3 c=texture(uAtl,vA).rgb,h=texture(uHi,vU).rgb;if(vI==0)c=mix(c,h,uHiOn);
  vec2 e=min(vU,1.-vU)/fwidth(vU);float a=clamp(min(e.x,e.y),0.,1.);o=vec4(c*1.04*a,a);}`;
const MV = COMMON + `in vec2 aU;out vec2 vU;void main(){vU=aU;float d=textureLod(uDep,aU,0.).r;gl_Position=uVP*vec4(photo(aU,d),1.);}`;
const MF = COMMON + `uniform vec2 uRes;uniform float uGrade;in vec2 vU;out vec4 o;void main(){
  uvec2 g=uvec2(vU*420.);if(F(H(g.x+g.y*4099u))>uSolid*1.001)discard;
  vec3 c=texture(uCov,vU).rgb;vec2 q=gl_FragCoord.xy/uRes-.5;float v=1.-.85*dot(q,q)*1.6;
  c=pow(c,vec3(1.06))*uGrade*(1.+.16*uMid)*v;c+=(F(H(uint(gl_FragCoord.x)+uint(gl_FragCoord.y)*8191u+uint(uT*24.)))-.5)*.018;o=vec4(c,1.);}`;
const TV = COMMON + `in vec2 aU;uniform vec4 uBox;uniform float uZ;out vec2 vU;void main(){vU=aU;gl_Position=uVP*vec4(O+vec3(uBox.x+(aU.x-.5)*uBox.z,uBox.y+(.5-aU.y)*uBox.w,uZ),1.);}`;
const TF = `#version 300 es
precision highp float;uniform sampler2D uTx;uniform float uRev,uOut;uniform vec3 uCol;in vec2 vU;out vec4 o;
float N(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 t=textureLod(uTx,vU,0.).rg;float g=t.g*255./240.;
  float on=smoothstep(g,g+.07,uRev*1.09);float n=N(vU*vec2(textureSize(uTx,0))/3.);
  float k=t.r*step(n,on*1.02)*step(uOut,n*.999+.001);
  float sh=clamp(textureLod(uTx,vU,4.5).r*1.5+textureLod(uTx,vU,6.).r*.9,0.,1.)*.62*(1.-uOut)*on;
  float a=k+sh*(1.-k);if(a<.004)discard;o=vec4(uCol*k,a);}`;
function prog(v, f) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.bindAttribLocation(p, 0, 'aU'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u };
}
function tex(im, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; }
/** 並べた1枚絵。隣の写真がにじまない段までの縮小版を使い、斜めの面でもぼけないようにする */
function atlas(im) { const t = tex(im, true), x = gl.getExtension('EXT_texture_filter_anisotropic'); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
/** 真ん中に出す1枚は、大きい写真が届いたら替える */
function sharpen(i) { const k = list[i]?.[0]; if (!k || LEAN || G.hiKey === k) return; G.hiKey = k; G.hiOn = 0; img(`../covers/${k}-${PHONE ? 640 : 1280}.webp`).then(im => { if (G.hiKey !== k) return; gl.deleteTexture(G.hi); G.hi = tex(im, true); G.hiOn = 1; }, () => { if (G.hiKey === k) G.hiKey = ''; }); }
const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]; };
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const look = (e, c) => { const z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

const PHONE = matchMedia('(pointer:coarse)').matches, LEAN = !!navigator.connection?.saveData; // LEAN = 通信量を抑える設定の人には、大きい写真を送らない
const FOV = 45 * Math.PI / 180, D = 5, V = { w: 0, h: 0, asp: 1, port: false, dpr: 1 };
let G = null, N = 0, NMAX = 0;
const st = { m: 0, solid: 0, focus: 0, rip: 9, S: 6, amp: 1.2, pan: [0, 0], grade: .8, act: new Float32Array(5), goal: new Float32Array(5), spot: new Float32Array(20), top: new Int32Array(5), next: null, low: 0, mid: 0, px: 0, py: 0, tx: 0, ty: 0, push: 0 };
const world = () => { const h = 2 * D * Math.tan(FOV / 2); return { h, w: h * V.asp }; };
function size() {
  V.w = innerWidth; V.h = innerHeight; V.asp = V.w / V.h; V.port = V.asp < 1; V.dpr = Math.min(devicePixelRatio || 1, PHONE ? 3 : 2) * (V.q || 1);
  cv.width = Math.round(V.w * V.dpr); cv.height = Math.round(V.h * V.dpr); if (gl) gl.viewport(0, 0, cv.width, cv.height); if (cur) frame(cur);
}
/** 写真をどう切り取るか。主役（手前にある物）を画面の決まった位置へ寄せる */
function frame(d) {
  const { w, h } = world(); st.S = Math.max(w, h) * 1.13; st.amp = st.S * .24; st.grade = clamp(.46 / d.lum, .56, .97);
  let u, v; if (d.look) [u, v] = d.look; else { let sx = 0, sy = 0, sm = 0; for (let y = 4; y < 44; y++) for (let x = 4; x < 44; x++) { const z = (d.depth[y * 48 + x] / 255) ** 4 * (1 - y / 70); sx += z * x; sy += z * y; sm += z; } u = sx / sm / 47; v = sy / sm / 47; }
  const mx = Math.max(0, (st.S - w) / 2 - .09 - w * .024), my = Math.max(0, (st.S - h) / 2 - .09);
  st.pan = [clamp((u - .5) * st.S + w * (V.port ? .1 : .14), -mx, mx), clamp((.5 - v) * st.S - h * .13, -my, my)]; 
}

/* ───────── 縦書き ───────── */
/** 長い行を2列に分ける所。ひらがなの後に漢字・カタカナ・英字が来る所か、読点の後だけ。無ければ切らない */
function cut(s) {
  let best = 0, bc = 99; for (let i = 2; i < s.length - 1; i++) {
    const p = s[i - 1], n = s[i], pt = '、。」？！'.includes(p); if (!(pt ? !/^(って|と|の|を|に|は|が|も|だ|が)|^[、。」？！…]/.test(s.slice(i)) : /[ぁ-ん]/.test(p) && /[一-龠々ァ-ヴa-zA-Z0-9０-９「“]/.test(n) && !'おごっ'.includes(p)) || /^(あだ名|思い出|やり直|引き止|言い訳|食べ物)/.test(s.slice(i - 2, i + 1))) continue;
    const open = (s.slice(0, i).match(/[「“]/g) || []).length > (s.slice(0, i).match(/[」”]/g) || []).length;
    const c = Math.abs(i - s.length / 2) - (pt ? 1.6 : 'はがをにでともての'.includes(p) ? .9 : 0) + ('きりみちしべえけせれげい'.includes(p) ? 1.2 : 0) + (open ? 1.5 : 0) + (i < 3 || s.length - i < 2 ? 1 : 0); if (c < bc) { bc = c; best = i; }
  } return best;
}
function columns(t) {
  let out = []; for (const s of t.replace(/[（(].*?[)）]/g, m => m.length > 8 ? '' : m).split(/[\s　]+/).filter(Boolean)) {
    if (s.length <= (V.port ? 9 : 8)) { out.push(s); continue; }
    const b = cut(s); if (!b) { out.push(s); continue; } out.push(s.slice(0, b), s.slice(b));
  } return out.length ? out : [t];
}
const SMALL = 'っゃゅょぁぃぅぇぉッャュョァィゥェォ', TURN = 'ー〜～…―—-（）()「」『』', RAISE = '、。';
function inkVertical(d, t) {
  const c = 150, cols = columns(t), n = cols.join('').length, len = Math.max(...cols.map((s, i) => s.length + i * .7)), gap = 1.26, W = Math.ceil((cols.length * gap + .5) * c), Hh = Math.ceil((len + .7) * c);
  const cv2 = document.createElement('canvas'), k = Math.min(1, 2048 / Math.max(W, Hh)); cv2.width = Math.ceil(W * k); cv2.height = Math.ceil(Hh * k); const x = cv2.getContext('2d'); x.scale(k, k); x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh);
  x.font = `800 ${c}px "S-${d.key}",HK,"Hiragino Mincho ProN","Yu Mincho",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; let i = 0;
  cols.forEach((s, ci) => { const cx = W - (ci * gap + .25 + gap / 2) * c; [...s].forEach((ch, j) => {
    const cy = (j + .85 + ci * .7) * c; x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgb(0,${Math.round(i / n * 240)},0)`; x.fillRect(cx - gap / 2 * c, cy - c / 2 - (j ? 0 : c), gap * c, c * (j === s.length - 1 ? 3 : 1) + (j ? 0 : c));
    x.globalCompositeOperation = 'lighter'; x.fillStyle = '#f00'; x.save(); x.translate(cx, cy + c * .03);
    if (TURN.includes(ch)) { x.rotate(Math.PI / 2); if (ch === 'ー') x.scale(1, -1); } else if (SMALL.includes(ch)) x.translate(c * .09, -c * .1); else if (RAISE.includes(ch)) x.translate(c * .62, -c * .58);
    x.fillText(ch, 0, 0); x.restore(); i++; }); });
  return { c: cv2, w: W / c, h: Hh / c, rows: len + .7 };
}
function inkFlat(d, t) {
  const c = 150, lh = 1.34, rows = [], max = V.port ? 11 : 18; let r = ''; for (const w of t.split(/\s+/)) { if (r && (r + ' ' + w).length > max) { rows.push(r); r = w; } else r = r ? r + ' ' + w : w; } rows.push(r);
  const cv2 = document.createElement('canvas'), x = cv2.getContext('2d'), F = [`italic 400 ${c * 1.2}px HKL,"Times New Roman",serif`, `800 ${c * .94}px "S-${d.key}",HK,"Hiragino Mincho ProN",serif`];
  // 英字は斜めの書体、日本語は明朝のまま。続いている所ごとにまとめて書く
  const runs = rows.map(s => (s.match(/[ -ɏ‘-”]+|[^ -ɏ‘-”]+/g) || []).map(q => { const f = F[/[ -ɏ‘-”]/.test(q[0]) ? 0 : 1]; x.font = f; return { q, f, w: x.measureText(q).width }; }));
  const W = Math.ceil(Math.max(...runs.map(a => a.reduce((m, o) => m + o.w, 0))) + c), Hh = Math.ceil((rows.length * lh + .4) * c), k = Math.min(1, 2048 / Math.max(W, Hh)), n = rows.join('').length; let i = 0;
  cv2.width = Math.ceil(W * k); cv2.height = Math.ceil(Hh * k); x.scale(k, k); x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.textBaseline = 'middle';
  runs.forEach((a, ri) => { let px = c / 2; const y = (ri * lh + .2 + lh / 2) * c; for (const o of a) { x.font = o.f; [...o.q].forEach((ch, j) => { const at = px + x.measureText(o.q.slice(0, j)).width; x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgb(0,${Math.round(i++ / n * 240)},0)`; x.fillRect(at - (px === c / 2 && !j ? c / 2 : 0), y - c * lh / 2, W, c * lh); }); px += o.w; } });
  x.globalCompositeOperation = 'lighter'; x.fillStyle = '#f00'; runs.forEach((a, ri) => { let px = c / 2; for (const o of a) { x.font = o.f; x.fillText(o.q, px, (ri * lh + .2 + lh / 2) * c); px += o.w; } });
  return { c: cv2, w: W / c, h: Hh / c, flat: true };
}
const latin = t => (t.match(/[a-z]/gi) || []).length > t.replace(/\s/g, '').length * .55;
/** 歌詞の置き場所。写真の奥の広い所を選び、手前の物が文字の前を横切るのは1割までにする。上は案内と打った言葉、下は曲名とボタンの、実際の位置に重ねない */
function place(d, k) {
  const { w, h } = world(), box = q => $(q).getBoundingClientRect(), near = 1 - Math.min(.55, st.push + .06) / (D - st.amp * .62), at = y => (.5 - y / V.h) * h * near; // near = 歌が進むとカメラが寄って、文字が大きく見える分
  const foot = Math.min(V.h, ...['#sub', '.song', '#pp', '#sp'].map(box).filter(r => r.height).map(r => r.top));
  const over = [['nav', -6], ['#said', 4]].map(([q, m]) => [box(q), m]).filter(([r]) => r.height).map(([r, m]) => [((r.right + 10) / V.w - .5) * w, at(r.bottom + m)]); // 上にある物の、右端と下端
  const top = h * (V.port ? .405 : .43), bot = Math.max(-h * (V.port ? (L === 'ja' ? .165 : .075) : L === 'ja' ? .3 : .24), at(foot - 12)), maxH = top - bot;
  const f0 = k.flat ? Math.min(w * .86 / k.w, h * .13) : Math.min(maxH / k.h, w * (V.port ? .235 : .16), h * .15, w * .8 / k.w);
  let best = null;
  for (const sc of [1, .84, .7]) for (let i = 0; i <= 12; i++) {
    let em = Math.min(f0 * sc, maxH / k.h), up = top, bw, bh, cx;
    for (let again = 0; again < 2; again++) {
      bw = k.w * em; bh = k.h * em; const lo = -w * .46 + bw / 2, hi = w * .46 - bw / 2; cx = lo >= hi ? 0 : mix(lo, hi, k.flat ? Math.floor(i / 3) / 4 : i / 12);
      const hit = over.filter(([x]) => (cx - bw / 2 + em * .35) / near < x); if (again || !hit.length) break; up = Math.min(top, ...hit.map(([, y]) => y + em * .3)); em = Math.min(em, (up - bot) / k.h); // 横が重なる時は、その下から始める（.35 と .3 は、文字の絵のまわりの余白）
    }
    const cy = k.flat ? mix(up - bh / 2, bot + bh / 2, [0, .5, 1][i % 3]) : up - bh / 2, z = []; let fg = 0;
    for (let a = 0; a < 9; a++) for (let b = 0; b < 12; b++) { const u = (cx + (a / 8 - .5) * bw + st.pan[0]) / st.S + .5, v = .5 - (cy + (b / 11 - .5) * bh + st.pan[1]) / st.S, q = d.depth[clamp(Math.round(v * 47), 0, 47) * 48 + clamp(Math.round(u * 47), 0, 47)] / 255; z.push(q); fg += clamp((q - .3) / .35, 0, 1) * (1.25 - b / 22); }
    z.sort((p, q) => p - q); const s = fg / 108 + (1 - em / f0) * .85 + Math.abs(cx - w * .22) / w * .22; if (!best || s < best.s) best = { s, cx, cy, bw, bh, d90: z[Math.floor(z.length * .9)] };
  }
  const z = clamp((best.d90 - .35) * st.amp * 1.16 + .06, -.3 * st.amp, st.amp * .62), f = (D - z) / D;
  return { box: [best.cx * f, best.cy * f, best.bw * f, best.bh * f], z, flat: k.flat };
}
let ink = [], shown = -1;
function setLine(d, i) {
  if (i === shown) return; shown = i; const now = performance.now(); ink.forEach(x => { if (!x.out) x.out = now; });
  const l = d.lines[i]; if (!l) return; const k = latin(l[0]) ? inkFlat(d, l[0]) : inkVertical(d, l[0]), t = tex(k.c, true); $('#sub').textContent = L === 'ja' ? '' : l[3]; // 訳の段の高さが決まってから、置き場所を選ぶ
  ink.push({ t, ...place(d, k), a: l[1], b: l[2], out: 0 });
}

/* ───────── 進める ───────── */
let act = null; // {t0, kind}
const DUR = CALM ? 500 : 2300;
function draw(now) {
  requestAnimationFrame(draw); const t = now / 1000, dt = Math.min(.05, t - (draw.t || t)); draw.t = t; pace(dt);
  const T1 = CALM ? 0 : t; st.rip += dt; swap(); for (let i = 0; i < 5; i++) st.act[i] += ((st.next ? 0 : st.goal[i]) - st.act[i]) * Math.min(1, dt * (st.next ? 14 : 5));
  st.focus += ((st.goal.some(x => x > .02) ? 1 : 0) - st.focus) * Math.min(1, dt * 4); st.px += (st.tx - st.px) * dt * 2.4; st.py += (st.ty - st.py) * dt * 2.4;
  if (act?.kind === 'in') { const p = clamp((now - act.t0) / DUR, 0, 1); st.m = Math.max(act.from, p); st.solid = clamp((p - .74) / .26, 0, 1); if (p >= 1) act = null; }
  else if (act?.kind === 'out') { const p = clamp((now - act.t0) / (CALM ? 300 : 1300), 0, 1); st.solid = clamp(1 - p * 4, 0, 1) * act.s; st.m = act.from * (1 - p); if (p >= 1) { act.done?.(); act = null; } }
  const tm = au.currentTime, live = cur && root.dataset.s === 'reply';
  if (live) {
    const i = clamp(Math.floor(tm * cur.fps), 0, cur.n - 1), on = au.paused ? 0 : 1; st.low += ((cur.low[i] / 255) * on - st.low) * Math.min(1, dt * 16); st.mid += ((cur.mid[i] / 255) * on - st.mid) * Math.min(1, dt * 16); st.push += dt * .012;
    let li = -1; cur.lines.forEach((l, j) => { if (tm >= l[1] - .06) li = j; }); const l = cur.lines[li], nx = cur.lines[li + 1]; if (nx && tm > nx[1] - .3 && ink.length && !ink.at(-1).out && shown === li) ink.at(-1).out = now; if (st.m > .8 && l) { if (tm > l[2] + 1.4 && !(au.ended)) { if (shown >= 0 && ink.length && !ink.at(-1).out && li < cur.lines.length - 1) ink.at(-1).out = now; } else if (tm >= line0 - .1 && !au.ended) setLine(cur, li); }
    $('#pg').style.transform = `scaleX(${clamp((tm - Math.max(0, line0 - 1)) / (cur.dur - Math.max(0, line0 - 1)), 0, 1)})`;
  } else { st.low *= .95; st.mid *= .95; }
  const e = ease(clamp(st.m * 1.1, 0, 1)), hm = HOME(), hp = hm.p, ht = hm.t, O = [0, 2.2, -1], pu = Math.min(.55, st.push);
  const sw = CALM ? 0 : 1, cam = [O[0] + st.px * .34 + Math.sin(t * .23) * .1 * sw, O[1] - st.py * .22 + Math.sin(t * .31) * .05 * sw, O[2] + D - pu], cT = [O[0] + st.px * .05, O[1], O[2] + .4];
  const eye = hp.map((x, i) => mix(x + (i === 0 ? st.px * .5 + Math.sin(t * .13) * .25 * sw : i === 1 ? -st.py * .25 + Math.sin(t * .4) * .06 * sw : 0), cam[i], e)), tgt = ht.map((x, i) => mix(x, cT[i], e)), fov = mix(hm.f * Math.PI / 180, FOV, e);
  const VP = mul(persp(fov, V.asp, .05, 60), look(eye, tgt)), px = cv.height / 2 / Math.tan(fov / 2);
  gl.clearColor(.027, .027, .031, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
  const base = ({ u }) => { gl.uniform1f(u.uT, T1 % 4000); gl.uniform1f(u.uLow, st.low); gl.uniform1f(u.uMid, st.mid); gl.uniform1f(u.uS, st.S); gl.uniform1f(u.uAmp, st.amp); gl.uniform1f(u.uSolid, st.solid); gl.uniform2fv(u.uPan, st.pan); gl.uniformMatrix4fv(u.uVP, false, VP); [[G.cov, 'uCov', 0], [G.dep, 'uDep', 1]].forEach(([x, n, i]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); }); };
  const pics = u => [[G.atl, 'uAtl', 2], [G.atd, 'uAtd', 3], [G.hi, 'uHi', 4]].forEach(([x, n, i]) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
  if (st.solid > 0) { gl.useProgram(G.mesh.p); base(G.mesh); gl.uniform2f(G.mesh.u.uRes, cv.width, cv.height); gl.uniform1f(G.mesh.u.uGrade, st.grade); gl.bindVertexArray(G.gv); gl.drawElements(gl.TRIANGLES, G.gn, gl.UNSIGNED_INT, 0); }
  { const { p, u } = G.pts; gl.useProgram(p); base(G.pts); gl.bindVertexArray(G.nv); gl.uniform1ui(u.uCnt, list.length); gl.uniform1f(u.uM, st.m); gl.uniform1f(u.uPx, px); gl.uniform1f(u.uFocus, st.focus * (1 - e)); gl.uniform1f(u.uRip, st.rip); gl.uniform1f(u.uN, N); gl.uniform1f(u.uMax, (V.port ? 13 : 15) * V.dpr); gl.uniform1f(u.uTS, V.port ? 1.18 : 1.5); gl.uniform2f(u.uG, V.port ? 10 : 15, V.port ? 17 : 15); gl.uniform2f(u.uAt, G.cols, G.rows); gl.uniform1fv(u.uA, st.act); gl.uniform4fv(u.uSpot, st.spot); gl.uniform1iv(u.uTop, st.top); gl.uniform3fv(u.uEye, HOME().p);
    pics(u); gl.drawArrays(gl.POINTS, 0, N); }
  if (st.m < .12) { // 波と、打った言葉に合う5枚の、写真の面
    const grid = V.port ? [10, 17] : [15, 15]; { const { p, u } = G.wave; gl.useProgram(p); base(G.wave); pics(u); gl.uniform1ui(u.uCnt, list.length); gl.uniform1f(u.uM, st.m); gl.uniform1f(u.uRip, st.rip); gl.uniform1f(u.uFocus, st.focus * (1 - e)); gl.uniform1f(u.uTS, V.port ? 1.18 : 1.5); gl.uniform2f(u.uG, ...grid); gl.uniform2f(u.uAt, G.cols, G.rows); gl.bindVertexArray(G.tv); gl.drawElementsInstanced(gl.TRIANGLES, G.tn, gl.UNSIGNED_INT, 0, grid[0] * (grid[1] + 1)); }
    if (st.act.some(x => x > .8)) { const { p, u } = G.quad; gl.useProgram(p); base(G.quad); pics(u); gl.uniform1f(u.uM, st.m); gl.uniform1f(u.uHiOn, G.hiOn); gl.uniform2f(u.uAt, G.cols, G.rows); gl.uniform1fv(u.uA, st.act); gl.uniform4fv(u.uSpot, st.spot); gl.uniform1iv(u.uTop, st.top); gl.uniform3fv(u.uEye, HOME().p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(G.tv); gl.drawElementsInstanced(gl.TRIANGLES, G.tn, gl.UNSIGNED_INT, 0, 5); gl.disable(gl.BLEND); } }
  if (ink.length && live) { const { p, u } = G.txt; gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(G.qv); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uCol, .965, .945, .9);
    ink = ink.filter(x => { const o = x.out ? (now - x.out) / 300 : 0; if (o >= 1) { gl.deleteTexture(x.t); return false; } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.t); gl.uniform1i(u.uTx, 0); gl[x.flat ? 'disable' : 'enable'](gl.DEPTH_TEST); gl.uniform4fv(u.uBox, x.box); gl.uniform1f(u.uZ, x.z); gl.uniform1f(u.uOut, o); gl.uniform1f(u.uRev, CALM ? 1 : clamp((tm - x.a + .12) / Math.max(.45, (x.b - x.a) * .92), 0, 1)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true; });
    gl.depthMask(true); gl.disable(gl.BLEND); }
}
/** 重い端末では、粒の数と細かさを自動で下げる */
let slow = 0, seen = 0; function pace(dt) { if (document.hidden || dt <= 0 || Q.has('hq')) return; seen++; if (seen < 30) return; slow = slow * .95 + dt * .05; if (seen % 45 === 0) { if (slow > .027 && N > 60000) { N = Math.floor(N * .7); if (N < NMAX * .5 && (V.q || 1) > .7) { V.q = .7; size(); } } } }

/* ───────── 流れ ───────── */
const state = s => { root.dataset.s = s; };
let timer = 0, tick = 0;
$('#w').addEventListener('input', () => { st.rip = 0; root.classList.toggle('typing', !!$('#w').value && (V.port || L !== 'ja')); clearTimeout(timer); if (still) return; const v = $('#w').value.trim(); glow(v); if (v) timer = setTimeout(() => { const r = pick(v); if (r) { song(r.k).catch(() => 0); cue(r.k, Math.max(0, lineAt(r) - 1)); } }, 380); });
$('#w').addEventListener('blur', () => root.classList.remove('typing'));
function glow(v) { const r = G && v && !HEAVY.test(v) ? rank(v) : null; if (!r) return light([]); const o = []; for (const x of r) { if (o.length > 4) break; if (!o.includes(G.ix[x.k])) o.push(G.ix[x.k]); } light(o); }
/** 光らせる曲を替える。1番が替わる時は、いったん粒に戻してから新しい写真を出す */
function light(o) { if (!o.length) { st.goal.fill(0); st.next = null; return; } if (o[0] === st.top[0] && st.goal[0] && !st.next) return; st.next = o; if (st.act[0] < .05) swap(); }
/** 入口のカメラ。写真を出す場所は、画面の中の位置（横・縦・大きさ）で決めて、そこから空間の位置に直す */
const HOME = () => V.port ? { p: [.15, 1.25, 6.7], t: [-.35, 3.15, -2], f: 71 } : { p: [1.1, 1.55, 6.5], t: [-.3, 2.75, -2], f: 56 };
const SPOT = { l: [[-.13, .2, .98], [-.78, .5, .36], [-.68, -.12, .34], [.36, .6, .32], [.42, -.1, .34]], p: [[0, .33, .53], [-.62, .77, .15], [.58, .76, .15], [-.66, -.1, .15], [.64, -.09, .15]] };
/** 写真の置き場所。キーボードが出ている時は、入力欄の上に残った見える範囲へ寄せる */
function spots() {
  const H = HOME(), fw = norm(sub(H.t, H.p)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), tn = Math.tan(H.f * Math.PI / 360), vv = window.visualViewport; let S = V.port ? SPOT.p : SPOT.l;
  if (vv && V.port && vv.height < V.h - 120 && document.activeElement === $('#w')) {
    const c = cv.getBoundingClientRect().top, vt = vv.pageTop - scrollY - c, free = $('#ask').getBoundingClientRect().top - c - vt, at = q => 1 - 2 * (vt + free * q) / V.h, z = clamp(2 * free * .8 / V.h, .12, .6), s = z * .4;
    if (free > 70) S = [[0, at(.5), z], [-.68, at(.28), s], [.68, at(.26), s], [-.7, at(.74), s], [.7, at(.76), s]];
  }
  S.forEach(([x, y, z], i) => { const D2 = i ? 5.2 : 4.4; for (let a = 0; a < 3; a++) st.spot[i * 4 + a] = H.p[a] + D2 * (fw[a] + rt[a] * x * tn * V.asp + up[a] * y * tn); st.spot[i * 4 + 3] = z * D2 * tn; });
}
function swap() { const o = st.next; if (!o || st.act[0] > .06) return; st.next = null; spots(); for (let i = 0; i < 5; i++) { st.top[i] = o[i] ?? 0; st.goal[i] = o[i] === undefined ? 0 : 1; } sharpen(o[0]); }
const meta = {}; const lineAt = r => meta[r.k + r.i] ?? 0;
function pick(v) { const now = rank(v); if (!now) return null; ranked = now; const fresh = ranked.filter(r => !used.slice(-12).includes(r.k)); return fresh[0] && fresh[0].s > ranked[0].s - .12 ? fresh[0] : ranked[0]; }
$('#ask').addEventListener('submit', e => { e.preventDefault(); submit('typed'); });
let turn = 0;
async function submit(via) {
  clearTimeout(timer); // 打ってすぐ送った時に、後から来る下読みが歌を止めないように
  const v = $('#w').value.trim(); if (!v) { $('#w').focus(); return; } if (HEAVY.test(v)) return care();
  $('#w').blur(); const n = ++turn;
  const q = quick(v); if (!up && !(lit && q?.r?.length)) { if (!still) unlock(); toast(T[L].wait, 1); $('#go').setAttribute('aria-busy', 'true'); try { first = !!q; if (q) await Promise.all([Promise.race([drawn, ready]), learn(q)]); if (!q?.r?.length) await ready; } catch { return toast(T[L].fail); } finally { $('#go').removeAttribute('aria-busy'); } if (n !== turn) return; toast(''); }
  const r = pick(v); if (!r) { toast(T[L].words); return $('#w').focus(); } // 絵文字や記号だけの時
  asked = v; track('hero_cta', { cta: 'henka_' + via, song_key: r.k });
  if (still) { location.href = `${UP}${L === 'ja' ? '' : 'en/'}song/${r.k}/`; return; } // 描けない端末は、その曲のページで返す
  glow(v); go(r);
}
/** iPhone は、押した瞬間に鳴らし始めないと後から音を出せない */
let opening = 0;
function unlock() { const n = ++opening; au.muted = true; au.play().then(() => { if (n === opening) { au.pause(); au.muted = false; } }, () => { if (n === opening) au.muted = false; }); }
async function go(r, gift) {
  turn++; used.push(r.k); const at = Math.max(0, lineAt(r) - 1); opening++; au.muted = false; cue(r.k, at); au.volume = 1; const p = au.play(); p?.catch(() => 0);
  let d; try { d = await song(r.k); } catch { au.pause(); return toast(T[L].fail); }
  line0 = d.lines[r.i]?.[1] ?? 0; const from = st.m; if (from > .5) await new Promise(ok => { act = { kind: 'out', t0: performance.now(), from, s: st.solid, done: ok }; });
  ink.forEach(x => gl.deleteTexture(x.t)); ink = []; shown = -1; cur = d; d.i = r.i; frame(d);
  for (const k of ['cov', 'dep']) gl.deleteTexture(G[k]); G.cov = tex(d.cover, true); G.dep = tex(d.depthImg); fine(d); st.push = 0; act = { kind: 'in', t0: performance.now(), from: 0 };
  if (au.currentTime > line0 - .45 && !au.paused) au.currentTime = Math.max(0, line0 - 1); // 読み込みに時間がかかった時は、頭の行からやり直す
  if (au.paused && !au.ended) au.play().catch(() => 0); // 読み込みの順番で止まっていたら、もう一度鳴らす
  label(); state('reply'); $('#shade').style.opacity = 1; track('preview_play', { song_title: d.title, song_key: d.key });
  history.replaceState(gift ? null : { mine: 1 }, '', `?s=${d.key}&l=${r.i}`); // 自分で聴いた印。打った言葉は残さない
}
/** 返事の写真は画面いっぱいに出るので、大きい版（2048）がある曲は、届いたら替える。切り替わりの動きの途中では替えない */
function fine(d) { if (LEAN || !G.big.has(d.key) || st.S / world().h * cv.height < 1400) return; img(`../covers/${d.key}-2048.webp`).then(im => { const put = () => { if (cur !== d) return; if (act) return setTimeout(put, 200); gl.deleteTexture(G.cov); G.cov = tex(im, true); }; put(); }, () => 0); }
const same = (a, b) => (a || '').toLowerCase().replace(/[^a-z0-9ぁ-龠]/g, '') === (b || '').toLowerCase().replace(/[^a-z0-9ぁ-龠]/g, '');
function label() {
  const d = cur, t = T[L]; $('#said').textContent = asked ? t.said(asked) : ''; $('#tt').textContent = d.title; $('#te').textContent = L === 'ja' ? '' : [d.ro, d.titleEn].filter((x, i, a) => x && !same(x, d.title) && !(i && same(x, a[0]))).join(' — '); root.style.setProperty('--ac', d.accent); $('#other').style.visibility = brain ? '' : 'hidden'; // 頭脳が届くまで、次の歌は選べない
  $('#sp').href = d.links.spotify; $('#ap').href = d.links.apple; $('#yt').href = d.links.youtube; $('#am').href = d.links.amazon; $('#ly').href = `${UP}${L === 'ja' ? '' : 'en/'}song/${d.key}/`;
}
for (const [id, p] of [['sp', 'spotify'], ['ap', 'apple'], ['yt', 'youtube'], ['am', 'amazon']]) $('#' + id).addEventListener('click', () => { au.pause(); track('platform_click', { platform: p, song_title: cur.title, song_key: cur.key }); });
$('#again').onclick = e => { track('hero_cta', { cta: 'henka_again', song_key: cur.key }); if (!e.detail) setTimeout(() => $('#w').focus({ preventScroll: true }), 60); /* キー操作の時だけ入力欄へ */ au.pause(); $('#w').value = ''; light([]); asked = ''; state('home'); act = { kind: 'out', t0: performance.now(), from: st.m, s: st.solid }; history.replaceState(null, '', location.pathname); };
$('#other').onclick = () => { const n = (ranked.length ? ranked : brain?.reply.map(([k, i]) => ({ k, i, s: 0 })).sort(() => Math.random() - .5) || []).find(r => !used.includes(r.k)); if (n) { track('hero_cta', { cta: 'henka_other', song_key: cur.key }); go(n); } };
/** 贈るリンクは曲のページ（受け取る画面に曲名とジャケットが出る）。開いた人は、そのページの先頭の1行でここの ?s=&l= へ来る */
$('#send').onclick = async () => { track('hero_cta', { cta: 'henka_send', song_key: cur.key }); const u = `${UP}${L === 'ja' ? '' : 'en/'}song/${cur.key}/?gift=${cur.i}`, t = T[L].share(L === 'ja' ? cur.title : cur.titleEn || cur.title); if (navigator.share) return navigator.share({ text: t, url: u }).catch(() => 0); try { await navigator.clipboard.writeText(`${t} ${u}`); toast(T[L].copied); } catch { prompt('', u); } };
function care() { const t = T[L]; $('#w').blur(); light([]); $('#careT').textContent = t.ct; $('#careP').textContent = t.cp; $('#careX').textContent = t.cx; $('#careL').replaceChildren(...t.cl.map(([h, a, b]) => { const e = document.createElement('a'); e.href = h; if (h[0] === 'h') { e.target = '_blank'; e.rel = 'noopener'; } const s = document.createElement('b'); s.textContent = b; e.append(a, s); return e; })); const c = $('#care'); c.showModal ? c.showModal() : c.setAttribute('open', ''); }
$('#careX').onclick = () => { const c = $('#care'); c.close ? c.close() : c.removeAttribute('open'); $('#w').value = ''; };
$('#care').addEventListener('close', () => { $('#w').value = ''; });
let tt = 0; function toast(s, stay) { clearTimeout(tt); if (!s) return $('#toast').classList.remove('on'); $('#toast').textContent = s; $('#toast').classList.add('on'); if (!stay) tt = setTimeout(() => $('#toast').classList.remove('on'), 2800); }
addEventListener('pointermove', e => { st.tx = e.clientX / V.w * 2 - 1; st.ty = e.clientY / V.h * 2 - 1; }, { passive: true });
let rz = 0; addEventListener('resize', () => { if (still || !G) return; if (V.port && innerWidth === V.w && document.activeElement === $('#w')) return; clearTimeout(rz); rz = setTimeout(() => { size(); shown = -1; ink.forEach(x => gl.deleteTexture(x.t)); ink = []; }, 120); });
if (window.visualViewport) for (const ev of ['resize', 'scroll']) visualViewport.addEventListener(ev, () => { const k = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop); $('#ask').style.transform = k > 60 ? `translateY(${-k + 8}px)` : ''; spots(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { seen = 0; slow = 0; } });

/** 用意ができたら ready が済む。打つのが先でも、終わるのを待ってから返す */
let up = false, still = false, yes, no; const ready = new Promise((a, b) => { yes = () => { up = true; a(); }; no = b; }); ready.catch(() => 0);
let first = false, lit = false, open; const drawn = new Promise(a => { open = () => { lit = true; a(); }; }); // 曲の一覧と描く用意ができた（頭脳はまだ）。first = 決めてある言葉が、用意を待っている
/** 描けない端末・部品が読めない時。トップからは動かさず、波の写真1枚と入力欄を残す（別のページへ送ると、検索エンジンがトップを引っ越したと受け取る）。
 *  歌のリンク（?s=）で来た人だけ、その曲のページへ送る */
function bail() {
  const k = new URLSearchParams(location.search).get('s'); if (/^[a-z0-9]+$/.test(k || '')) return location.replace(`${UP}${L === 'ja' ? '' : 'en/'}song/${k}/`);
  still = true; root.classList.add('still'); (async () => { if (!list.length) list = (await get('songs.json')).songs; open(); await Promise.all(FIRST.map(learn)); if (!brain) await loadBrain(); yes(); })().catch(no);
}
// 端末が描画を打ち切った時（長く裏に置いた時など）は、画面に戻ってから開き直す。1分のうちに続けて起きる端末では描くのをやめる
cv.addEventListener('webglcontextlost', () => {
  let n = 9; try { const [c, at] = JSON.parse(sessionStorage.getItem('henka_lost2') || '[0,0]'); n = Date.now() - at < 6e4 ? c : 0; sessionStorage.setItem('henka_lost2', JSON.stringify([n + 1, Date.now()])); } catch { }
  const f = () => { au.pause(); n > 1 ? bail() : location.reload(); };
  document.hidden ? document.addEventListener('visibilitychange', f, { once: true }) : f();
});

async function start() {
  if (!gl && !Q.has('lang') && !Q.has('s')) L = 'ja'; // 描けない端末（検索エンジンを含む）には、ページに書いてある日本語のまま見せる
  mine = !!history.state?.mine; words(); if (!gl) return bail();
  const [ix, a, z] = await Promise.all([get('songs.json'), img('atlas.webp'), img('atlas-d.webp')]); list = ix.songs;
  G = { ix: Object.fromEntries(list.map((s, i) => [s[0], i])), cols: ix.cols, rows: ix.rows, big: new Set(ix.big || []), atl: atlas(a), atd: tex(z), hi: tex(), hiOn: 0, hiKey: '', wave: prog(SV, SF), quad: prog(QV, QF), cov: tex(), dep: tex(), pts: prog(PV, PF), mesh: prog(MV, MF), txt: prog(TV, TF), nv: gl.createVertexArray() };
  const phone = PHONE, n = phone ? 300 : 420, P = new Float32Array((n + 1) ** 2 * 2), I = new Uint32Array(n * n * 6); let q = 0; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { P[q++] = x / n; P[q++] = y / n; } q = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * (n + 1) + x; I.set([i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2], q); q += 6; }
  const vao = (d, i) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (i) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); } return v; };
  G.gv = vao(P, I); G.gn = I.length; G.qv = vao(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  { const k = phone ? 14 : 22, p = new Float32Array((k + 1) ** 2 * 2), x = new Uint32Array(k * k * 6); let a = 0; for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) { p[a++] = i / k; p[a++] = j / k; } a = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const c = j * (k + 1) + i; x.set([c, c + k + 1, c + 1, c + 1, c + k + 1, c + k + 2], a); a += 6; } G.tv = vao(p, x); G.tn = x.length; }
  N = NMAX = +Q.get('n') || (phone ? 320000 : 620000); size(); requestAnimationFrame(draw);
  open(); // 頭脳（1.4MB）は、いま出す歌の部品と電波を取り合わないように、その後で読む
  const set = Promise.all(FIRST.map(learn)); (first ? set : Promise.resolve()).then(() => Promise.all([...cache.values()].map(p => p.catch(() => 0)))).then(loadBrain).then(() => { yes(); if (!LEAN && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4032) img('atlas-l.webp').then(im => { gl.deleteTexture(G.atl); G.atl = atlas(im); }, () => 0); if (cur) { label(); if (asked) ranked = rank(asked) || []; } if ($('#w').value) glow($('#w').value.trim()); }).catch(no);
  const k = Q.get('s'); if (k && G.ix[k] !== undefined) { const i = +Q.get('l') || 0; $('#home').hidden = true; $('#gift').hidden = false; light([G.ix[k]]); song(k).catch(() => 0); get(`s/${k}.json`).then(d => { meta[k + i] = d.lines[i]?.[1] ?? 0; cue(k, Math.max(0, meta[k + i] - 1)); }).catch(() => 0); $('#giftB').onclick = () => { track('hero_cta', { cta: mine ? 'henka_replay' : 'henka_gift_open', song_key: k }); $('#gift').hidden = true; $('#home').hidden = false; go({ k, i }, !mine); mine = false; words(); }; }
}
start().catch(e => { console.error(e); G = null; bail(); });
if (Q.has('debug')) window.__h = { st, au, think, feats, fnv, V, get ink() { return ink; }, get N() { return N; }, get cur() { return cur; }, get G() { return G; } };
