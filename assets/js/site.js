/* Page behaviour shared by index.html and mensal.html. Every part checks that its markup exists. */
const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Buttons: the label rolls up on hover, so it needs its own text as a second line. */
$$('.btn .lbl').forEach((l) => {
  const t = l.textContent.trim();
  l.dataset.t = t;
  l.innerHTML = '';
  const s = document.createElement('span');
  s.textContent = t;
  l.append(s);
});

/* Small screens: the menu opens under the header. */
(() => {
  const head = $('.site-head'), btn = $('.menu-btn');
  if (!head || !btn) return;
  const set = (open) => { head.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  btn.addEventListener('click', () => set(!head.classList.contains('open')));
  $$('.site-nav a', head).forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();

/* Headline arrives word by word. Screen readers get the sentence in one piece. */
$$('.words').forEach((el) => {
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.innerHTML = text.split(' ').map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${w}</span>`).join(' ');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
});

/* Reveal on entry. */
(() => {
  const els = $$('.rv');
  if (!els.length || reduce || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((e) => io.observe(e));
})();

/* Hero comparison: each number counts up with its bar. Delay and duration match .vs i in the CSS.
   The counter is hidden from screen readers; they get the final number in a hidden span. */
const counts = reduce ? [] : $$('.vs b').map((b) => {
  const end = Number(b.textContent.trim()), me = !!b.closest('.me');
  const v = document.createElement('span'); v.className = 'vh'; v.textContent = end;
  b.setAttribute('aria-hidden', 'true'); b.after(v); b.textContent = '0';
  return { b, end, delay: me ? 300 : 450, dur: me ? 900 : 1400 };
});
function count({ b, end, delay, dur }) {
  const t0 = performance.now() + delay;
  const step = (t) => {
    const p = Math.min(1, Math.max(0, (t - t0) / dur));
    b.textContent = Math.round(end * (1 - Math.pow(1 - p, 4)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Charts and meters fill when they come into view. */
function go(el) {
  el.classList.add('go');
  $$('[data-v]', el).forEach((m) => m.style.setProperty('--v', m.dataset.v));
  counts.filter((c) => el.contains(c.b)).forEach(count);
}
(() => {
  const els = $$('.chart, .stat, .vs');
  if (!('IntersectionObserver' in window)) { els.forEach(go); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { go(e.target); io.unobserve(e.target); } }), { threshold: .3 });
  els.forEach((e) => io.observe(e));
})();

/* 180 answers: the dots fill question by question and the two numbers count what has landed.
   COL and ROW match --t in the CSS (.tally .p); LAND is when a dot reads as filled. */
(() => {
  const fig = $('.tally');
  if (!fig || reduce || !('IntersectionObserver' in window)) return;
  const COL = 70, ROW = 22, LAND = 260;
  const dots = $$('.p', fig).map((d) => ({
    at: Number(d.style.getPropertyValue('--i')) * COL + Number(d.style.getPropertyValue('--r')) * ROW + LAND,
    hit: d.classList.contains('h'),
  }));
  const [hitN, allN] = $$('.tally-sum b', fig);
  /* Screen readers get the final numbers, never the count in progress. */
  [hitN, allN].forEach((b) => {
    const v = document.createElement('span'); v.className = 'vh'; v.textContent = b.dataset.n;
    b.setAttribute('aria-hidden', 'true'); b.after(v);
  });
  const end = dots.reduce((m, d) => Math.max(m, d.at), 0);
  const show = (t) => {
    let a = 0, h = 0;
    for (const d of dots) if (d.at <= t) { a++; if (d.hit) h++; }
    hitN.textContent = h; allN.textContent = a;
  };
  show(-1);
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    fig.classList.add('go');
    const t0 = performance.now();
    const step = (now) => { const t = now - t0; show(t); if (t < end) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, { threshold: .45 });
  io.observe(fig);
})();

/* Phones: the three points under the 180 answers open on tap; 01 starts open. Computers show all three. */
(() => {
  const list = $('.nlist.static');
  if (!list) return;
  const mq = window.matchMedia('(max-width:600px)');
  const items = $$(':scope > li', list);
  const heads = items.map((li) => $('.nhead', li));
  const set = (li, on) => { li.classList.toggle('on', on); $('.nhead', li).setAttribute('aria-expanded', on); };
  heads.forEach((h, k) => {
    const toggle = () => { if (mq.matches) set(items[k], !items[k].classList.contains('on')); };
    h.addEventListener('click', toggle);
    h.addEventListener('keydown', (e) => { if (mq.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
  });
  const apply = () => {
    list.classList.toggle('tap', mq.matches);
    heads.forEach((h) => {
      if (mq.matches) { h.setAttribute('role', 'button'); h.tabIndex = 0; }
      else { h.removeAttribute('role'); h.removeAttribute('tabindex'); h.removeAttribute('aria-expanded'); }
    });
    items.forEach((li, k) => { if (mq.matches) set(li, k === 0); else li.classList.add('on'); });
  };
  apply();
  mq.addEventListener('change', apply);
})();

/* Numbered lists: one item open at a time. */
function accordion(list, onOpen) {
  const items = $$(':scope > li', list);
  function open(li) {
    items.forEach((it) => {
      const on = it === li;
      it.classList.toggle('on', on);
      $('button', it).setAttribute('aria-expanded', on);
    });
    if (onOpen) onOpen(li);
  }
  items.forEach((li) => $('button', li).addEventListener('click', () => open(li)));
}
$$('[data-stack]').forEach((list) => accordion(list));

/* Rules: one statement at a time. Arrows, swipe and keys. Never moves on its own. */
$$('.slider').forEach((box) => {
  const slides = $$('.slide', box), count = $('.count', box);
  let i = 0;
  const two = (n) => String(n).padStart(2, '0');
  function show(k) {
    i = (k + slides.length) % slides.length;
    slides.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-hidden', j !== i); });
    if (count) count.textContent = `${two(i + 1)} / ${two(slides.length)}`;
  }
  $('.prev', box).addEventListener('click', () => show(i - 1));
  $('.next', box).addEventListener('click', () => show(i + 1));
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  let sx = null;
  box.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  box.addEventListener('pointerup', (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) show(i + (e.clientX < sx ? 1 : -1)); sx = null; });
  show(0);
});

/* Order form: sends through Web3Forms and replaces itself with a thank-you note. */
/* Validation: Portuguese messages written under each field (not the browser's vanishing popups).
   Fields are checked on submit, then again as the visitor corrects them. */
const erroDe = (i) => {
  const v = i.value.trim();
  if (i.name === 'hotel' && !v) return 'Escreva o nome do hotel.';
  if (i.name === 'email') {
    if (!v) return 'Escreva o seu email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Este email parece incompleto. Exemplo: nome@hotel.pt';
  }
  if (i.name === 'booking' && v && !/booking\./i.test(v)) return 'Este link não parece ser da Booking. Pode deixar o campo vazio.';
  return '';
};
const marca = (i) => {
  const m = erroDe(i), p = document.getElementById(i.getAttribute('aria-describedby'));
  i.setAttribute('aria-invalid', m ? 'true' : 'false');
  if (p) { p.textContent = m; p.hidden = !m; }
  return !m;
};
const valido = (f) => {
  const campos = $$('input[aria-describedby]', f);
  const maus = campos.filter((i) => !marca(i));
  campos.forEach((i) => { i.dataset.visto = '1'; });
  if (maus.length) maus[0].focus();
  return !maus.length;
};
$$('form[data-pedido] input[aria-describedby]').forEach((i) => {
  i.addEventListener('input', () => { if (i.dataset.visto) marca(i); });
  i.addEventListener('blur', () => { if (i.dataset.visto) marca(i); });
});
$$('form[data-pedido]').forEach((f) => {
  const estado = $('[data-estado]', f), botao = $('button[type=submit]', f), texto = estado.textContent;
  const rotulo = (t) => { const l = $('.lbl', botao); l.dataset.t = t; $('span', l).textContent = t; };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!valido(f)) return;
    botao.disabled = true; rotulo('A enviar…'); estado.classList.remove('erro'); estado.textContent = texto;
    fetch(f.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) })
      .then((r) => r.json().then((d) => { if (!r.ok || !d.success) throw new Error(d.message); }))
      .then(() => {
        const hotel = $('[name=hotel]', f).value.trim(), email = $('[name=email]', f).value.trim();
        const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };
        const ok = el('div', 'feito'); ok.setAttribute('role', 'status'); ok.tabIndex = -1;
        /* "para «Nome»" avoids the do/da error with names such as "Quinta" or "Casa". */
        const p1 = el('p', '', hotel ? 'Obrigado. Recebi o pedido para «' + hotel + '».' : 'Obrigado. Recebi o seu pedido.');
        const p2 = el('p', '', 'Respondo no mesmo dia útil para ');
        p2.append(el('b', '', email), ', a confirmar o pedido. Não tem de fazer mais nada.');
        const p2b = el('p', '', 'O diagnóstico chega até 48 horas depois. Paga 149 € depois de o ler, em 7 dias.');
        const p3 = el('p', 'feito-nota', 'Não vê a minha resposta? Veja a pasta de spam. Se o email estiver errado, escreva para ');
        const m = el('a', '', 'henrique@olhardefora.pt'); m.href = 'mailto:henrique@olhardefora.pt';
        p3.append(m, '.');
        const p4 = el('p', 'feito-nota'); const ex = el('a', '', 'Ver o exemplo de diagnóstico'); ex.href = '#exemplo'; p4.append(ex);
        const p5 = el('p', 'assina', 'Henrique Reis');
        ok.append(p1, p2, p2b, p3, p4, p5); f.replaceWith(ok); ok.focus();
      })
      .catch(() => {
        botao.disabled = false; rotulo('Pedir o diagnóstico'); estado.classList.add('erro');
        estado.innerHTML = 'O pedido não foi enviado. Tente outra vez, ou fale comigo no <a href="https://wa.me/351910413155">WhatsApp</a>, pelo <a href="tel:+351910413155">910&nbsp;413&nbsp;155</a> ou por <a href="mailto:henrique@olhardefora.pt">email</a>.';
      });
  });
});
