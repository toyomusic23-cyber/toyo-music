/* 白い廊下（2027-01-02）。歩くと、近づいた絵の曲が左右の壁から聞こえる。絵を押すと正面に立つ。
 * 1枚の画面いっぱいの三角形に、廊下を光線で計算して描く（外の部品なし・WebGL2）。
 * 座標: x=右 y=上 z=奥。目の高さが y=0。曲は 左→右→左… と STEP/2 ずつずれて並ぶ。 */
(() => {
'use strict';
const $ = id => document.getElementById(id), body = document.body, cv = $('gl');
const N = SONGS.length, STEP = 400, Z0 = 900, CY = 410, FY = -310, AY = 20, HI = 6;
const END = Z0 + N * STEP / 2 + 500, MAXZ = END - 760;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const zOf = i => Z0 + i * STEP / 2, sideOf = i => i % 2 ? 1 : -1;
let raf = 0, view = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pad = n => String(n).padStart(2, '0');
const track = (event, s, o) => (window.dataLayer = window.dataLayer || []).push(Object.assign({ event, song_title: s && s.title, song_key: s && s.key, platform: undefined, location: 'walk' }, o));
$('n').textContent = N;

const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) { $('nogl').hidden = false; return; }

const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform vec2 uC; uniform float uF,uH,uEnd,uVid; uniform vec3 uCam; uniform vec2 uYaw; uniform int uHi[${HI}]; uniform float uOn;
uniform sampler2DArray tLow,tBig,tTag; uniform sampler2D tEnd,tVid;
out vec4 o;
const float STEP=${STEP}.,Z0=${Z0}.,CY=${CY}.,FY=${FY}.,AY=${AY}.; const int N=${N};
vec3 ray(vec2 f){vec3 d=vec3((f-uC)/uF,1.);return vec3(d.x*uYaw.x+d.z*uYaw.y,d.y,d.z*uYaw.x-d.x*uYaw.y);}
float box(vec2 q,vec2 b){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 pic(int i,vec2 uv,vec2 gx,vec2 gy){
  if(float(i)==uVid)return lin(textureGrad(tVid,uv,gx,gy).rgb);
  for(int k=0;k<${HI};k++)if(uHi[k]==i)return lin(textureGrad(tBig,vec3(uv,float(k)),gx,gy).rgb);
  return lin(textureGrad(tLow,vec3(uv,float(i)),gx,gy).rgb);}
// 壁: p=当たった点, gx/gy=となりの画素とのずれ
vec3 wall(vec3 p,float s,vec3 gx,vec3 gy){
  float off=s>0.?STEP*.5:0.; float k=floor((p.z-Z0-off)/STEP+.5); float dz=p.z-Z0-off-k*STEP;
  int i=int(k)*2+(s>0.?1:0); bool has=k>=0.&&i<N;
  vec2 q=vec2(-s*dz,p.y-AY),ga=vec2(-s*gx.z,gx.y),gb=vec2(-s*gy.z,gy.y);
  float w=max(length(ga)+length(gb),.05)*.6;
  float h=(p.y-FY)/(CY-FY);
  vec3 c=vec3(.75,.744,.722)*mix(.84,1.,smoothstep(0.,.35,h))*mix(1.,.90,smoothstep(.8,1.,h));
  float sp=exp(-dot(q*vec2(.0062,.0052)-vec2(0.,.16),q*vec2(.0062,.0052)-vec2(0.,.16))*1.15);
  if(has)c+=vec3(.20,.192,.17)*sp;
  c*=1.-.35*exp(-(p.y-FY)/34.);
  if(has){
    c*=1.-.50*exp(-max(box(q+vec2(0.,20.),vec2(128.)),0.)/17.)*smoothstep(150.,90.,q.y);
    float d=box(q,vec2(135.));
    vec2 uv=vec2(q.x,-q.y)/244.+.5;
    vec3 a=vec3(.86,.855,.83)*(.93+.1*sp);
    float e=box(q,vec2(122.));
    a*=1.-.22*smoothstep(3.,0.,abs(e-1.))*step(0.,e);
    if(e<w+1.){vec2 f=vec2(1.,-1.)/244.;a=mix(a,pic(i,clamp(uv,.002,.998),ga*f,gb*f)*(.97+.1*sp),smoothstep(w,-w,e));}
    a=mix(vec3(.012),a,smoothstep(w,-w,d+4.));
    c=mix(c,a,smoothstep(w,-w,d));
    vec2 t=q-vec2(-60.,-170.); float l=box(t,vec2(75.,19.));
    c*=1.-.16*exp(-max(box(t+vec2(0.,2.),vec2(75.,19.)),0.)/2.5);
    if(l<w){vec2 f=vec2(1./150.,-1./38.);c=mix(c,vec3(.88)*textureGrad(tTag,vec3(t*f+.5,float(i)),ga*f,gb*f).r,smoothstep(w,-w,l));}
  }
  float b=p.y-FY-16.; c=mix(c,vec3(.50,.494,.47),smoothstep(w,-w,b)); c*=1.-.35*exp(-abs(b)/1.2)*step(b,1.)/(1.+w);
  return c;}
vec3 ceiling(vec3 p,float w){
  float x=abs(p.x); vec3 c=vec3(.66,.655,.637)*mix(1.,.74,smoothstep(uH*.4,uH,x));
  float z=mod(p.z,300.)-150.; float l=box(vec2(p.x,z),vec2(13.,104.));
  c+=vec3(.20,.195,.18)*exp(-max(l,0.)/36.);
  return mix(c,vec3(1.5,1.47,1.4),smoothstep(w,-w,l));}
vec3 endw(vec3 p,vec3 gx,vec3 gy){
  vec2 q=vec2(p.x,p.y-30.); vec3 c=vec3(.76,.753,.73)+vec3(.18,.172,.15)*exp(-dot(q*.0042,q*.0042));
  vec2 f=vec2(1./360.,-1./180.); vec2 uv=q*f+.5;
  if(all(lessThan(abs(uv-.5),vec2(.5))))c*=textureGrad(tEnd,uv,gx.xy*f,gy.xy*f).r;
  return mix(c,vec3(.50,.494,.47),step(p.y,FY+16.));}
vec3 air(vec3 c,float d){return mix(c,vec3(.93,.925,.905),1.-exp(-max(d-500.,0.)/3600.));}
// 光線が最初に当たる面（1,2=左右の壁 3=天井 4=床 5=突き当たり 6=背中側）
int hit(vec3 r,vec3 d,out float t){
  float tx=d.x>0.?(uH-r.x)/d.x:d.x<0.?(-uH-r.x)/d.x:1e9, ty=d.y>0.?(CY-r.y)/d.y:d.y<0.?(FY-r.y)/d.y:1e9, tz=d.z>0.?(uEnd-r.z)/d.z:d.z<0.?(-700.-r.z)/d.z:1e9;
  t=min(tx,min(ty,tz)); return t==tx?(d.x>0.?2:1):t==ty?(d.y>0.?3:4):d.z>0.?5:6;}
vec3 on(int m,vec3 r,vec3 d,float s){float t=m<3?((m==2?uH:-uH)-r.x)/d.x:m==3?(CY-r.y)/d.y:m==4?(FY-r.y)/d.y:(s-r.z)/d.z;return r+d*t;}
vec3 shade(int m,vec3 p,vec3 gx,vec3 gy){
  if(m<3)return wall(p,m==2?1.:-1.,gx,gy);
  if(m==3)return ceiling(p,max(length(gx)+length(gy),.1)*.6);
  return m==5?endw(p,gx,gy):vec3(.7,.69,.66);}
void main(){
  vec2 f=gl_FragCoord.xy; vec3 d=ray(f),dx=ray(f+vec2(1.,0.)),dy=ray(f+vec2(0.,1.)); float t;
  int m=hit(uCam,d,t); vec3 p=uCam+d*t,c; float S=d.z>0.?uEnd:-700.;
  vec3 gx=on(m,uCam,dx,S)-p,gy=on(m,uCam,dy,S)-p;
  if(m==4){
    vec3 e=normalize(d); float fr=.13+.62*pow(1.-abs(e.y),3.2);
    c=vec3(.40,.395,.378)*mix(.62,1.,smoothstep(uH,uH*.45,abs(p.x)));
    c+=vec3(.10)*exp(-p.x*p.x/(uH*uH*.16));
    float w=max(abs(gx.z)+abs(gy.z),.2); c*=1.-.28*smoothstep(1.2+w,0.,abs(mod(p.z,STEP)-STEP*.5))/(1.+w*.6);
    vec3 r=vec3(1.,-1.,1.),q=uCam*r+vec3(0.,2.*FY,0.),b=d*r; float t2; // 床の下の鏡の目から見る
    int n=hit(p,b,t2); vec3 P=p+b*t2; float blur=5.+t2*.02;
    vec3 hx=on(n,q,dx*r,S)-P,hy=on(n,q,dy*r,S)-P;
    c=mix(c,min(shade(n,P,hx*blur,hy*blur),vec3(1.1)),fr*mix(1.,.55,smoothstep(0.,500.,t2)));
  } else c=shade(m,p,gx,gy);
  c=air(c,t*length(d))*uOn;
  c=c/(1.+max(c-.82,0.)*.7);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o=vec4(c,1.);}`;

function prog() {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.linkProgram(p); gl.useProgram(p); return p;
}
const P = prog(), U = {};
if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { $('nogl').hidden = false; return; }
for (const k of ['uC', 'uF', 'uH', 'uEnd', 'uVid', 'uCam', 'uYaw', 'uHi', 'uOn', 'tLow', 'tBig', 'tTag', 'tEnd', 'tVid']) U[k] = gl.getUniformLocation(P, k);
gl.bindVertexArray(gl.createVertexArray());
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
function tex(unit, loc, kind) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); gl.uniform1i(loc, unit);
  for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, a, gl.CLAMP_TO_EDGE);
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (aniso) gl.texParameteri(kind, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
}
const A = gl.TEXTURE_2D_ARRAY, T2 = gl.TEXTURE_2D;
tex(0, U.tLow, A); gl.texStorage3D(A, 9, gl.RGBA8, 256, 256, N);
tex(1, U.tBig, A); gl.texStorage3D(A, 11, gl.RGBA8, 1024, 1024, HI);
tex(2, U.tTag, A); gl.texStorage3D(A, 10, gl.R8, 512, 130, N);
tex(3, U.tEnd, T2);
tex(4, U.tVid, T2); gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texImage2D(T2, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
const c256 = mk(256, 256), c1k = mk(1024, 1024), cTag = mk(512, 130), dirty = new Set();
c1k.imageSmoothingQuality = c256.imageSmoothingQuality = 'high';
const load = (src, n = 2) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = e => n ? setTimeout(() => load(src, n - 1).then(ok, no), 1200) : no(e); im.src = src; });   // 電波が弱い時のため2回まで読み直す
function put(unit, layer, c, fmt) { gl.activeTexture(gl.TEXTURE0 + unit); gl.texSubImage3D(A, 0, 0, 0, layer, c.canvas.width, c.canvas.height, 1, fmt || gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); dirty.add(unit); wake(); }
// 入口に近い絵から順に、小さい絵を全部読む（全部で約0.7MB）
c256.fillStyle = '#cfcdc6'; c256.fillRect(0, 0, 256, 256); for (let i = 0; i < N; i++) put(0, i, c256);
async function lows(from) {
  const order = SONGS.map((_, i) => i).sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (order.length) { const i = order.shift();
    try { const im = await load(`../covers/${SONGS[i].key}-240.webp`); c256.drawImage(im, 0, 0, 256, 256); put(0, i, c256); } catch (e) {} } }));
}
let EN = {};
function tags() {
  SONGS.forEach((s, i) => {
    const c = cTag; c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 130); c.fillStyle = '#1a1a18';
    let z = 44; do c.font = `600 ${z}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`; while (c.measureText(s.title).width > 464 && (z -= 2) > 20);
    c.fillText(s.title, 24, 62); c.fillStyle = '#6c6b65'; c.font = '400 25px "Hiragino Sans","Noto Sans JP",sans-serif';
    c.fillText(`${pad(i + 1)}　${s.mood}`, 24, 104, 464); put(2, i, c, gl.RED);
  });
  const e = mk(1024, 512); e.fillStyle = '#fff'; e.fillRect(0, 0, 1024, 512); e.fillStyle = '#161614'; e.textAlign = 'center';
  e.font = '400 250px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'; e.fillText(N + '曲', 512, 290);
  e.font = '500 44px "Hiragino Sans","Noto Sans JP",sans-serif'; e.fillText('ここまで、ぜんぶ Toyo。', 512, 400);
  gl.activeTexture(gl.TEXTURE3); gl.texImage2D(T2, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, e.canvas); gl.generateMipmap(T2);
}
// 近い絵だけ、大きい絵に替える
const slots = Array.from({ length: HI }, () => ({ i: -1, ready: false, big: false, use: 0 }));
async function hi(i, big) {
  let s = slots.find(x => x.i === i);
  if (s && (s.big || !big)) { s.use = performance.now(); return; }
  if (!s) { s = slots.reduce((a, b) => a.use < b.use ? a : b); s.ready = false; }
  s.i = i; s.big = big; s.use = performance.now();
  try { const im = await load(`../covers/${SONGS[i].key}-${big ? 1280 : 640}.webp`); if (s.i !== i || s.big !== big) return;
    c1k.drawImage(im, 0, 0, 1024, 1024); put(1, slots.indexOf(s), c1k); s.ready = true; } catch (e) { if (s.i === i) s.i = -1; }
}

// ---- 音: 近い曲ほど大きく、遠い曲はこもって聞こえる ----
let ac = null, out = null, muted = true, held = false;
const voices = new Map();
function sound(on) {
  muted = !on;
  if (on && !ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination); }
  if (ac) { ac.resume(); out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .12); }
  $('snd').hidden = false; $('snd').textContent = on ? '音を消す' : '音を出す'; label();
}
function voice(i) {
  let v = voices.get(i); if (v) return v;
  v = { i, src: null, at: 0, dur: 30 }; voices.set(i, v);
  v.g = ac.createGain(); v.g.gain.value = 0; v.lp = ac.createBiquadFilter(); v.lp.type = 'lowpass'; v.lp.frequency.value = 500; v.pan = ac.createStereoPanner();
  v.lp.connect(v.pan).connect(v.g).connect(out);
  fetch(`../audio/${SONGS[i].key}.m4a`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => {
    if (voices.get(i) !== v) return;
    v.src = ac.createBufferSource(); v.src.buffer = buf; v.src.loop = true; v.src.connect(v.lp); v.src.start(); v.at = ac.currentTime; v.dur = buf.duration;
  }).catch(() => { if (voices.get(i) === v) { v.bad = true; } });
  return v;
}
function drop(v) { voices.delete(v.i); v.g.gain.setTargetAtTime(0, ac.currentTime, .15); setTimeout(() => { try { v.src && v.src.stop(); } catch (e) {} v.g.disconnect(); }, 900); }
function mix(speed) {
  if (!ac || muted || ac.state !== 'running') return;
  const want = new Map();
  if (st === 'stand') want.set(cur, [1, 20000, 0]);
  else if (st === 'walk') { const e = cam.z + lead;
    for (let i = near - 1; i <= near + 1; i++) if (i >= 0 && i < N) { const d = Math.abs(zOf(i) - e) / (STEP / 2), g = Math.pow(clamp(1.15 - d, 0, 1), 1.5);
      if (g > .01 && (speed < 900 || voices.has(i))) want.set(i, [g * .85, 400 + 19000 * Math.pow(clamp(1.1 - d, 0, 1), 2), sideOf(i) * .6]); } }
  for (const [i, [g, f, p]] of want) { const v = voice(i), t = ac.currentTime; v.g.gain.setTargetAtTime(g, t, .16); v.lp.frequency.setTargetAtTime(f, t, .16); v.pan.pan.setTargetAtTime(p, t, .2); }
  for (const v of [...voices.values()]) if (!want.has(v.i)) { v.g.gain.setTargetAtTime(0, ac.currentTime, .2); if (Math.abs(v.i - near) > 2 || voices.size > 4) drop(v); }
}

// ---- 動くジャケット: 正面に立った時だけ、絵が動き出す ----
let vid = null, vidOn = -1, vidNew = false;
function movie(i) {
  if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); vid = null; } vidOn = -1;
  if (i < 0 || RM || !MOTION.covers[SONGS[i].key] || (navigator.connection && navigator.connection.saveData)) return;
  const v = vid = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.src = `../media/cover-${SONGS[i].key}.mp4`; v.play().catch(() => {});
  const tick = () => { if (vid !== v) return; if (v.readyState >= 2) { vidNew = true; wake(); } v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : setTimeout(tick, 40); };
  v._i = i; v.addEventListener('playing', tick, { once: true });
}

// ---- 歩く ----
let st = 'door', cur = -1, near = 0, W = 1, H = 1, dpr = 1, half = 210, lead = 600, foc = 1;
const cam = { z: 0, x: 0, yaw: 0, k: 0 }, goal = { z: 0, look: 0 }; let v = 0, glide = 0, shown = -1;
function size() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2) * scale;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  half = clamp(210 * (W / H) / .62, 210, 340); foc = H * .72; lead = Math.min(half * foc / (W / 2) + 60, 760); wake();
}
let scale = 1;
function set(s) { st = body.dataset.s = s; wake(); }
function label() {
  const s = SONGS[near]; $('nt').textContent = s.title; $('nn').textContent = `${near + 1} / ${N}${muted || Math.abs(zOf(near) - cam.z - lead) > STEP * .55 ? '' : '　試聴中'}`;
  if (st === 'stand') $('pp').textContent = muted || held ? '聴く' : 'とめる';
}
function stand(i, jump) {
  i = (i + N) % N; cur = near = i; const s = SONGS[i];
  const to = zOf(i); if (jump || Math.abs(to - cam.z) > STEP * 5) cam.z = clamp(to - Math.sign(to - cam.z || 1) * STEP * (jump ? 1.4 : 3), 0, END - 300);
  goal.z = to; v = 0; held = false; if (ac && !muted) ac.resume();
  const e = EN[s.key];
  $('cn').textContent = `${i + 1} / ${N}　${s.mood}`; $('ct').textContent = s.title; $('ce').textContent = e && e !== s.title ? e : ''; $('cl').textContent = s.line || '';
  $('sp').href = s.links.spotify; $('ly').href = `../song/${s.key}/`; $('pg').style.transform = 'scaleX(0)';
  hi(i, true); movie(i); set('stand'); label(); measure(); history.replaceState(null, '', '#' + s.key);
  track('song_view', s); if (!muted) track('preview_play', s);
}
function leave() { const i = cur; movie(-1); cur = -1; goal.z = clamp(zOf(i) - lead, 0, MAXZ); v = 0; held = false; if (ac) ac.resume(); set('walk'); label(); history.replaceState(null, '', location.pathname + location.search); }
let box = { x: 0, y: 0, w: 1, h: 1 };
function measure() { const r = $('card').getBoundingClientRect(), side = W > H; box = side ? { x: 0, y: 56, w: r.left, h: H - 72 } : { x: 0, y: 62, w: W, h: r.top - 66 }; }
function enter(on) { sound(on); set('walk'); glide = RM ? 0 : 1; const k = SONGS.findIndex(s => s.key === decodeURIComponent(location.hash.slice(1))); if (k >= 0) stand(k, true); track('hero_cta', null, { cta: on ? 'walk_sound' : 'walk_quiet' }); }

let last = 0, idle = 0, slow = 0, seen = 0, mipAt = 0;
const lerp = (a, b, t) => a + (b - a) * t;
function frame(now) {
  raf = 0; const gap = now - last, dt = clamp(gap / 1000, .001, .05); last = now;
  // 重い端末では、描く細かさを1段ずつ下げる
  if (gap < 200 && st !== 'door') { seen++; if (gap > 24) slow++; if (seen >= 90) { if (slow > 50 && scale > .55) { scale *= .8; size(); } seen = slow = 0; } }
  const ease = k => 1 - Math.exp(-dt * (RM ? 60 : k)), z0 = cam.z;
  if (st === 'door') { if (!RM) goal.z = 40 + 40 * Math.sin(now / 4200); }
  else if (st === 'walk') { if (glide) goal.z += 150 * dt; goal.z += v * dt; v *= Math.exp(-dt * 2.6); if (Math.abs(v) < 2) v = 0; goal.z = clamp(goal.z, 0, MAXZ); if (goal.z >= MAXZ) glide = 0; }
  const on = st === 'stand' ? 1 : 0;
  cam.z = lerp(cam.z, goal.z, ease(on || cam.k > .02 ? 3.6 : 9));
  cam.k = lerp(cam.k, on, ease(3.6)); if (Math.abs(cam.k - on) < .0005) cam.k = on;
  const sd = cur >= 0 ? sideOf(cur) : 0;
  cam.x = lerp(cam.x, -sd * (half - 36), ease(3.6)); cam.yaw = lerp(cam.yaw, sd * Math.PI / 2 + (on ? 0 : goal.look), ease(3.6));
  if (!drag) goal.look *= Math.exp(-dt * 2);
  const speed = Math.abs(cam.z - z0) / dt, D = half * 2 - 36;
  const bob = RM || on || st === 'door' ? 0 : clamp(speed / 260, 0, 1) * (1 - cam.k);
  const fS = Math.min(box.w * .43, box.h * .475) * D / 135, F = lerp(foc, fS, cam.k);
  const cx = lerp(W / 2, box.x + box.w / 2, cam.k), cy = lerp(H * .5, box.y + box.h / 2, cam.k) + cam.k * AY * F / D;
  view = { cx, cy, F, x: cam.x + 2.2 * Math.sin(cam.z / 48) * bob, y: 3 * Math.sin(cam.z / 24) * bob, z: cam.z, c: Math.cos(cam.yaw), s: Math.sin(cam.yaw) };

  if (st === 'walk') { const n = clamp(Math.round((cam.z + lead - Z0) / (STEP / 2)), 0, N - 1); if (n !== near || shown !== n) { near = shown = n; label(); }
    if (document.activeElement !== $('pos') || !sliding) $('pos').value = cam.z / MAXZ * 1000; }
  if (speed < 1200) { const b = on ? cur : near; for (let i = b - 1; i <= b + 3; i++) if (i >= 0 && i < N) hi(i, false); if (on) hi(cur, true); }
  if (now - idle > 90) { idle = now; mix(speed); if (st === 'walk') label(); if (on && voices.get(cur) && voices.get(cur).src && !held) { const q = voices.get(cur); $('pg').style.transform = `scaleX(${((ac.currentTime - q.at) % q.dur) / q.dur})`; } }

  if (dirty.size && now - mipAt > 120) { mipAt = now; for (const u of dirty) { gl.activeTexture(gl.TEXTURE0 + u); gl.generateMipmap(A); } dirty.clear(); }
  if (vidNew && vid) { vidNew = false; gl.activeTexture(gl.TEXTURE4); try { gl.texImage2D(T2, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid); vidOn = vid._i; } catch (e) {} }
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U.uC, cx * dpr, (H - cy) * dpr); gl.uniform1f(U.uF, F * dpr); gl.uniform1f(U.uH, half); gl.uniform1f(U.uEnd, END); gl.uniform1f(U.uVid, vidOn);
  gl.uniform3f(U.uCam, view.x, view.y, view.z); gl.uniform2f(U.uYaw, view.c, view.s); gl.uniform1iv(U.uHi, slots.map(s => s.ready ? s.i : -1)); gl.uniform1f(U.uOn, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // 止まっていて音も動画も無い時は、描くのを休む（電池のため）
  const still = speed < .5 && !v && !glide && !drag && !dirty.size && Math.abs(goal.look) < .001 && Math.abs(cam.k - on) < .001 && Math.abs(goal.z - cam.z) < .2;
  if (!still || (st === 'door' && !RM)) wake(); else if (ac && !muted && !held) setTimeout(wake, 100);
}
function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

// ---- 触る ----
function pick(x, y) { // 押した所の絵（描く側と同じ光線の計算）
  const a = (x - view.cx) / view.F, b = -(y - view.cy) / view.F, dx = a * view.c + view.s, dz = view.c - a * view.s; if (!dx) return -1;
  const s = dx > 0 ? 1 : -1, t = (s * half - view.x) / dx, z = view.z + dz * t, q = view.y + b * t - AY, k = Math.round((z - Z0 - (s > 0 ? STEP / 2 : 0)) / STEP), i = k * 2 + (s > 0 ? 1 : 0);
  return k >= 0 && i < N && Math.abs(z - zOf(i)) < 145 && q < 145 && q > -200 ? i : -1;
}
let drag = null, sliding = false; const stop = () => { glide = 0; $('tip').style.opacity = 0; };
cv.addEventListener('pointerdown', e => { if (!e.isPrimary) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, v: 0, far: false }; cv.setPointerCapture(e.pointerId); if (st === 'walk') v = 0; wake(); });
cv.addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary) return; const dy = e.clientY - drag.y, dx = e.clientX - drag.x, t = Math.max(1, e.timeStamp - drag.t);
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 9) drag.far = true;
  if (drag.far && st === 'walk') { stop(); const m = -dy * 2.4 * 640 / H; goal.z = clamp(goal.z + m, 0, MAXZ); drag.v = lerp(drag.v, m / t * 1000, .35); goal.look = clamp(goal.look - dx / W * 1.3, -.6, .6); }
  drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp; wake();
});
const up = e => {
  if (!drag || !e.isPrimary) return; const d = drag; drag = null; wake(); if (e.type === 'pointercancel') return;
  const mx = d.x - d.sx, my = d.y - d.sy;
  if (!d.far) { const i = pick(e.clientX, e.clientY); if (st === 'walk' && i >= 0) { stop(); stand(i); } else if (st === 'stand' && i !== cur) leave(); return; }
  if (st === 'walk') v = e.timeStamp - d.t > 90 ? 0 : clamp(d.v, -3200, 3200);
  else if (st === 'stand' && Math.abs(mx) > 50 && Math.abs(mx) > Math.abs(my)) stand(cur + (mx < 0 ? 1 : -1));
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (st !== 'walk') return; stop(); goal.z = clamp(goal.z + e.deltaY * (e.deltaMode ? 24 : 1) * 1.1, 0, MAXZ); wake(); }, { passive: false });
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !drag && view && st === 'walk') cv.style.cursor = pick(e.clientX, e.clientY) >= 0 ? 'pointer' : ''; });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target === $('pos')) return; const k = e.key;
  if (st === 'walk' && (k === 'ArrowUp' || k === 'ArrowDown')) { stop(); v = k === 'ArrowUp' ? 620 : -620; e.preventDefault(); wake(); }
  else if (st === 'stand' && k === 'Escape') leave(); else if (st === 'stand' && (k === 'ArrowRight' || k === 'ArrowLeft')) stand(cur + (k === 'ArrowRight' ? 1 : -1));
});
$('enter').onclick = () => enter(true); $('quiet').onclick = () => enter(false);
$('near').onclick = () => { stop(); stand(near); };
$('pos').addEventListener('input', () => { sliding = true; stop(); v = 0; goal.z = $('pos').value / 1000 * MAXZ; wake(); });
for (const t of ['change', 'pointerup', 'blur']) $('pos').addEventListener(t, () => { sliding = false; });
$('snd').onclick = () => { held = false; sound(muted); wake(); };
$('pp').onclick = () => { if (muted) { held = false; sound(true); track('preview_play', SONGS[cur]); } else { held = !held; held ? ac.suspend() : ac.resume(); label(); } wake(); };
$('prev').onclick = () => stand(cur - 1); $('next').onclick = () => stand(cur + 1); $('back').onclick = leave;
$('sp').onclick = () => track('platform_click', SONGS[cur], { platform: 'spotify' });
$('ly').onclick = () => track('lyric_view', SONGS[cur]);
addEventListener('resize', () => { size(); if (st === 'stand') measure(); });
document.addEventListener('visibilitychange', () => { if (ac) document.hidden || held ? ac.suspend() : ac.resume(); if (vid) document.hidden ? vid.pause() : vid.play().catch(() => {}); last = performance.now(); wake(); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

if (matchMedia('(hover:hover) and (pointer:fine)').matches) $('tip').textContent = 'スクロールで進みます。絵を押すと前に立ちます。';
size(); tags(); lows(Math.max(0, SONGS.findIndex(s => '#' + s.key === location.hash))); wake();
fetch('../henka/songs.json').then(r => r.json()).then(j => { for (const s of j.songs) EN[s[0]] = s[2]; if (cur >= 0) $('ce').textContent = EN[SONGS[cur].key] !== SONGS[cur].title ? EN[SONGS[cur].key] : ''; }).catch(() => {});
window.__walk = { cam, goal, voices, stand, leave, get st() { return st; }, get near() { return near; }, get scale() { return scale; }, get vidOn() { return vidOn; }, get ac() { return ac; }, err: () => gl.getError() };
})();
