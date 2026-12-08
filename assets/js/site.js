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

/* Numbered lists: one item open at a time. An item can also choose the figure shown beside the list. */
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
$$('[data-figs]').forEach((box) => {
  const figs = $$('[data-fig]', box);
  accordion($('.nlist', box), (li) => {
    figs.forEach((f) => {
      const on = f.dataset.fig === li.dataset.show;
      if (on && f.hidden) { f.classList.remove('go'); f.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => go(f))); }
      else if (!on) f.hidden = true;
    });
  });
});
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
/* Validation messages in Portuguese instead of the browser's own. */
$$('form[data-pedido]').forEach((f) => {
  const msg = { hotel: 'Escreva o nome do hotel.', email: 'Escreva o seu email.' };
  $$('input[required]', f).forEach((i) => {
    i.addEventListener('invalid', () => {
      i.setCustomValidity(i.validity.valueMissing ? msg[i.name] || 'Preencha este campo.'
        : i.validity.typeMismatch ? 'Este email parece incompleto. Exemplo: nome@hotel.pt' : '');
    });
    i.addEventListener('input', () => i.setCustomValidity(''));
  });
});
$$('form[data-pedido]').forEach((f) => {
  const estado = $('[data-estado]', f), botao = $('button[type=submit]', f), texto = estado.textContent;
  const rotulo = (t) => { const l = $('.lbl', botao); l.dataset.t = t; $('span', l).textContent = t; };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    botao.disabled = true; rotulo('A enviar…'); estado.classList.remove('erro'); estado.textContent = texto;
    fetch(f.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) })
      .then((r) => r.json().then((d) => { if (!r.ok || !d.success) throw new Error(d.message); }))
      .then(() => {
        const hotel = $('[name=hotel]', f).value.trim();
        const ok = document.createElement('div'); ok.className = 'feito'; ok.setAttribute('role', 'status'); ok.tabIndex = -1;
        const p1 = document.createElement('p'); p1.textContent = 'Obrigado. Recebi o pedido' + (hotel ? ' do ' + hotel : '') + '.';
        const p2 = document.createElement('p'); p2.textContent = 'Respondo-lhe por email, para o endereço que indicou. O diagnóstico chega 48 horas depois de eu confirmar o pedido.';
        const p3 = document.createElement('p'); p3.className = 'assina'; p3.textContent = 'Henrique Reis';
        ok.append(p1, p2, p3); f.replaceWith(ok); ok.focus();
      })
      .catch(() => {
        botao.disabled = false; rotulo('Pedir o diagnóstico'); estado.classList.add('erro');
        estado.innerHTML = 'O pedido não foi enviado. Tente outra vez, ou escreva para <a href="mailto:henrique@olhardefora.pt">henrique@olhardefora.pt</a>.';
      });
  });
});
