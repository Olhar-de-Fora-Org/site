/* Water texture panels: a marbled ink texture, drawn once on a 2D canvas, shown through a
   WebGL shader that ripples slowly and answers the pointer with expanding rings.
   Usage: <div class="water" data-agua="teal|rust|night">…</div>, then agua(document).
   Phones, slow devices and reduced motion get one still frame. Off-screen panels pause. */

const PALETTES = {
  teal:  { stops: ['#0f6f78', '#123f5c', '#1b2550'], glow: [[40, 170, 180], [70, 200, 205], [30, 90, 140]], streak: 'rgba(180,235,240,.06)' },
  night: { stops: ['#123a56', '#16244a', '#111a38'], glow: [[30, 110, 140], [40, 70, 130], [20, 50, 100]], streak: 'rgba(170,210,240,.045)' },
  rust:  { stops: ['#4e1606', '#86331a', '#a8552e'], glow: [[200, 100, 60], [150, 60, 30], [230, 140, 90]], streak: 'rgba(255,220,200,.06)' },
};

function texture(name, w, h, seed) {
  const pal = PALETTES[name] || PALETTES.teal;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w * .2, h);
  pal.stops.forEach((s, i) => g.addColorStop(i / (pal.stops.length - 1), s));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // soft marbled ribbons
  if ('filter' in x) x.filter = 'blur(18px)';
  for (let i = 0; i < 26; i++) {
    const [cr, cg, cb] = pal.glow[i % pal.glow.length];
    x.strokeStyle = `rgba(${cr},${cg},${cb},${.06 + r() * .1})`;
    x.lineWidth = 30 + r() * 140;
    const y = r() * h, dy = (r() - .5) * h * .5;
    x.beginPath();
    x.moveTo(-100, y);
    x.bezierCurveTo(w * .3, y + dy, w * .6, y - dy * 1.2, w + 100, y + (r() - .5) * h * .3);
    x.stroke();
  }
  if ('filter' in x) x.filter = 'blur(2px)';
  x.strokeStyle = pal.streak;
  for (let i = 0; i < 140; i++) {
    const y = r() * h, sx = r() * w, len = 100 + r() * 380;
    x.lineWidth = .5 + r() * 2.5;
    x.beginPath(); x.moveTo(sx, y);
    x.bezierCurveTo(sx + len * .3, y - 18, sx + len * .7, y + 18, sx + len, y + (r() - .5) * 12);
    x.stroke();
  }
  if ('filter' in x) x.filter = 'none';
  // vignette
  const v = x.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .2, w / 2, h / 2, Math.max(w, h) * .75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)');
  x.fillStyle = v; x.fillRect(0, 0, w, h);
  return c;
}

const MAX = 16;
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision mediump float;
varying vec2 v;
uniform sampler2D img;
uniform vec2 view;
uniform float t, amb;
uniform vec4 rip[${MAX}];
void main(){
  float asp=view.x/view.y;
  vec2 q=vec2(v.x*asp,v.y);
  vec2 a=vec2(sin(q.y*6.0+t*.45)+.7*sin((q.x+q.y)*3.6-t*.33)+.25*sin(q.x*10.0-t*.8),
              cos(q.x*5.2-t*.4)+.7*cos((q.x-q.y)*4.4+t*.3)+.25*cos(q.y*11.0+t*.7));
  vec2 off=a*.0045*amb;
  float light=(a.x+a.y)*.01*amb;
  for(int i=0;i<${MAX};i++){
    vec4 r=rip[i];
    if(r.w<=0.0) continue;
    float age=t-r.z;
    if(age<0.0||age>2.4) continue;
    vec2 d=q-vec2(r.x*asp,r.y);
    float dist=length(d);
    float band=dist-age*.3;
    float fade=1.0-age/2.4; fade*=fade;
    float w=sin(band*58.0)*exp(-abs(band)*20.0)*fade*r.w;
    off+=(dist>.0001?d/dist:vec2(0.))*w*.011;
    light+=w*.07;
  }
  vec3 c=texture2D(img,clamp(v+vec2(off.x/asp,off.y),.001,.999)).rgb+light;
  gl_FragColor=vec4(c,1.);
}`;

function panel(el, live) {
  const canvas = document.createElement('canvas');
  canvas.className = 'agua';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uView = U('view'), uT = U('t'), uAmb = U('amb'), uRip = U('rip');

  const name = el.dataset.agua || 'teal';
  const seed = [...(el.id || name)].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 2147483646 + 1;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
  let texSize = '';
  function paint() {
    // texture sized to the panel shape, so nothing stretches
    const r = el.getBoundingClientRect();
    const k = Math.min(1, 1400 / Math.max(r.width, r.height, 1));
    const w = Math.max(64, Math.round(r.width * k)), h = Math.max(64, Math.round(r.height * k));
    const key = Math.round(w / 40) + 'x' + Math.round(h / 40);
    if (key === texSize) return;
    texSize = key;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, texture(name, w, h, seed));
  }

  const rip = new Float32Array(MAX * 4);
  let next = 0, last = null, raf = 0, running = false, visible = false;
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, live ? 1.5 : 1);
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; paint(); }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uView, w, h);
  }
  function draw(time) {
    size();
    gl.uniform1f(uT, time);
    gl.uniform1f(uAmb, live ? 1 : .6);
    gl.uniform4fv(uRip, rip);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function loop() { if (!running) return; draw(now()); raf = requestAnimationFrame(loop); }
  function play() { if (!live || running || !visible || document.hidden) return; running = true; raf = requestAnimationFrame(loop); }
  function pause() { running = false; cancelAnimationFrame(raf); }

  el.prepend(canvas);
  draw(3.2);
  requestAnimationFrame(() => canvas.classList.add('on'));

  if (!live) {
    new ResizeObserver(() => draw(3.2)).observe(el);
    return;
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : pause(); }, { rootMargin: '80px' }).observe(el);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    const t = now();
    if (last && Math.hypot(x - last.x, y - last.y) < .04 && t - last.t < .3) return;
    const speed = last ? Math.min(Math.hypot(x - last.x, y - last.y) / Math.max(t - last.t, .016), 3) : 1;
    last = { x, y, t };
    rip.set([x, y, t, Math.min(.3 + .22 * speed, .9)], next * 4);
    next = (next + 1) % MAX;
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); canvas.remove(); });
}

export function agua(root = document) {
  const mq = (q) => window.matchMedia(q).matches;
  const conn = navigator.connection;
  const live = !mq('(prefers-reduced-motion: reduce)') && mq('(hover: hover) and (min-width: 901px)')
    && !(conn && conn.saveData) && !(navigator.deviceMemory && navigator.deviceMemory < 4);
  root.querySelectorAll('[data-agua]').forEach((el) => { try { panel(el, live); } catch (e) { /* the CSS gradient stays */ } });
}
