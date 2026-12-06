/* Page behaviour shared by index.html and mensal.html. Every part checks that its markup exists. */
const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canPin = !reduce && window.matchMedia('(min-width: 768px)').matches;
root.classList.add('js', canPin ? 'js-pin' : 'no-pin');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Scroll work runs once per frame. */
const onScroll = [];
let ticking = false;
function tick() { ticking = false; onScroll.forEach((f) => f()); }
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
window.addEventListener('resize', () => requestAnimationFrame(tick));
const progress = (el) => { const r = el.getBoundingClientRect(); const span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : (r.top < innerHeight / 2 ? 1 : 0); };

/* Header hides while reading down, comes back on the way up. */
(() => {
  const head = $('.site-head');
  if (!head) return;
  let lastY = scrollY;
  onScroll.push(() => {
    const y = scrollY;
    if (Math.abs(y - lastY) < 6) return;
    head.classList.toggle('hide', y > lastY && y > 300 && !head.contains(document.activeElement));
    lastY = y;
  });
})();

/* Reveal on entry. */
(() => {
  const els = $$('.rv');
  if (!els.length || reduce || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  els.forEach((e) => io.observe(e));
})();

/* Statement: the sentence lights up word by word while the section is pinned. */
(() => {
  const sec = $('.statement');
  if (!sec) return;
  const p = $('p', sec);
  const words = p.textContent.trim().split(/\s+/);
  p.setAttribute('aria-label', p.textContent.trim());
  p.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  const spans = $$('.w', p);
  if (!canPin) { spans.forEach((s) => s.classList.add('on')); return; }
  onScroll.push(() => {
    const n = Math.round(Math.min(1, progress(sec) * 1.25) * spans.length);
    spans.forEach((s, i) => s.classList.toggle('on', i < n));
  });
})();

/* Pinned list: one item opens at a time as you scroll through the section. */
$$('.pinlist').forEach((sec) => {
  const items = $$('.acc li', sec);
  sec.style.setProperty('--n', items.length);
  if (!canPin) return;
  let cur = -1;
  onScroll.push(() => {
    const i = Math.min(items.length - 1, Math.floor(progress(sec) * items.length * 0.999));
    if (i === cur) return;
    cur = i;
    items.forEach((li, j) => li.classList.toggle('on', j === i));
  });
});

/* Tabs that switch the figure card and its chart. */
$$('[data-tabs]').forEach((box) => {
  const tabs = $$('[role=tab]', box);
  function show(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $$(`[data-for="${t.id}"]`).forEach((p) => { p.hidden = !on; });
    });
    if (focus) tab.focus();
    $$('.chart:not([hidden])', box).forEach(go);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
});

/* Charts and meters fill when they come into view. */
function go(el) {
  el.classList.add('go');
  $$('[data-v]', el).forEach((m) => m.style.setProperty('--v', m.dataset.v));
}
(() => {
  const els = $$('.chart, .stat');
  if (!('IntersectionObserver' in window)) { els.forEach(go); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { go(e.target); io.unobserve(e.target); } }), { threshold: .3 });
  els.forEach((e) => io.observe(e));
})();

/* Stepper card: three sample pages, one caption at a time. */
$$('.steps-card').forEach((card) => {
  const shots = $$('.shot', card), says = $$('.says p', card), btns = $$('.nav button', card);
  let i = 0, timer = 0;
  function show(k) {
    i = (k + shots.length) % shots.length;
    shots.forEach((s, j) => s.classList.toggle('on', j === i));
    says.forEach((p, j) => { p.hidden = j !== i; });
    btns.forEach((b, j) => b.setAttribute('aria-current', j === i));
  }
  btns.forEach((b, j) => b.addEventListener('click', () => { show(j); stop(); }));
  shots.forEach((s, j) => s.addEventListener('pointerenter', () => { show(j); stop(); }));
  function stop() { clearInterval(timer); timer = 0; }
  show(0);
  if (!reduce) {
    timer = setInterval(() => show(i + 1), 4200);
    card.addEventListener('focusin', stop);
  }
});

/* Carousel: arrows, swipe and keys. Never moves on its own. */
$$('.carousel').forEach((car) => {
  const track = $('.track', car), slides = $$('.slide', car);
  let i = 0;
  function show(k) {
    i = Math.max(0, Math.min(slides.length - 1, k));
    const s = slides[i];
    const x = s.offsetLeft + s.offsetWidth / 2 - car.clientWidth / 2;
    track.style.transform = `translateX(${-x}px)`;
    slides.forEach((el, j) => { el.classList.toggle('on', j === i); el.setAttribute('aria-hidden', j !== i); });
    $('.prev', car).disabled = i === 0;
    $('.next', car).disabled = i === slides.length - 1;
  }
  $('.prev', car).addEventListener('click', () => show(i - 1));
  $('.next', car).addEventListener('click', () => show(i + 1));
  car.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  let sx = null;
  car.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  car.addEventListener('pointerup', (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) show(i + (e.clientX < sx ? 1 : -1)); sx = null; });
  window.addEventListener('resize', () => show(i));
  show(0);
});

/* Sample pages answer the pointer: the page under it lifts. */
(() => {
  const pile = $('.pile');
  if (!pile || !window.matchMedia('(hover:hover)').matches || reduce) return;
  const pages = $$('.pg', pile);           // left to right
  const edges = [.24, .36, .5];
  pile.addEventListener('pointermove', (e) => {
    const r = pile.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    let i = 0; while (i < edges.length && x > edges[i]) i++;
    pages.forEach((p, j) => { const d = Math.abs(i - j); p.style.setProperty('--lift', d === 0 ? 1 : d === 1 ? .35 : 0); p.classList.toggle('up', d === 0); });
  });
  pile.addEventListener('pointerleave', () => pages.forEach((p) => { p.style.removeProperty('--lift'); p.classList.remove('up'); }));
})();

/* Order form: sends through Web3Forms and replaces itself with a thank-you note. */
$$('form[data-pedido]').forEach((f) => {
  const estado = $('[data-estado]', f), botao = $('button[type=submit]', f), texto = estado.textContent;
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    botao.disabled = true; botao.textContent = 'A enviar…'; estado.classList.remove('erro'); estado.textContent = texto;
    fetch(f.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) })
      .then((r) => r.json().then((d) => { if (!r.ok || !d.success) throw new Error(d.message); }))
      .then(() => {
        const hotel = $('[name=hotel]', f).value.trim();
        const ok = document.createElement('div'); ok.className = 'feito'; ok.setAttribute('role', 'status'); ok.tabIndex = -1;
        const p1 = document.createElement('p'); p1.textContent = 'Obrigado. Recebi o pedido' + (hotel ? ' do ' + hotel : '') + '.';
        const p2 = document.createElement('p'); p2.textContent = 'Respondo-lhe por email, para o endereço que indicou.';
        ok.append(p1, p2); f.replaceWith(ok); ok.focus();
      })
      .catch(() => {
        botao.disabled = false; botao.textContent = 'Pedir o diagnóstico'; estado.classList.add('erro');
        estado.innerHTML = 'O pedido não foi enviado. Tente outra vez, ou escreva para <a href="mailto:henrique@olhardefora.pt">henrique@olhardefora.pt</a>.';
      });
  });
});

tick();
