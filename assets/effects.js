// Small motion effects shared by the homepage and the hardgoods page:
//  - magnetic buttons: nav links and project cards drift toward the cursor
//  - clip-path reveal: card photos wipe in as they scroll into view
//  - click momentum: hardgoods cutouts spin and hop when clicked, then settle upright
// All of it is skipped when the visitor asks for reduced motion.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // ---- Magnetic buttons (mouse only; touch has no hover to drift toward) ----
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const magnets = [];
    const addMagnets = (selector, pull, reach, max) => {
      document.querySelectorAll(selector).forEach(el => {
        // keep the element's own transitions and add a soft one for the drift
        const own = getComputedStyle(el).transition;
        const soft = 'translate 0.35s cubic-bezier(0.2, 0.8, 0.2, 1)';
        el.style.transition = own && !own.startsWith('all 0s') ? `${own}, ${soft}` : soft;
        magnets.push({ el, pull, reach, max, on: false });
      });
    };
    addMagnets('.nav-link, .filter, .sky-link, .fly-skip', 0.3, 16, 8);

    let mx = -1e4, my = -1e4, queued = false;
    const update = () => {
      queued = false;
      magnets.forEach(m => {
        const r = m.el.getBoundingClientRect();
        const inside = mx > r.left - m.reach && mx < r.right + m.reach &&
                       my > r.top - m.reach && my < r.bottom + m.reach;
        if (inside) {
          const dx = mx - (r.left + r.width / 2);
          const dy = my - (r.top + r.height / 2);
          const cap = v => Math.max(-m.max, Math.min(m.max, v * m.pull)).toFixed(1);
          m.el.style.translate = `${cap(dx)}px ${cap(dy)}px`;
          m.on = true;
        } else if (m.on) {
          m.el.style.translate = '';
          m.on = false;
        }
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; queue(); }, { passive: true });
    addEventListener('scroll', queue, { passive: true });
    document.addEventListener('pointerleave', () => { mx = my = -1e4; queue(); });
  }

  // ---- Tiles lift and tilt toward the cursor (mouse only) ----
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.bento > .tile').forEach(tile => {
      let raf = 0, px = 0, py = 0;
      const apply = () => {
        raf = 0;
        if (tile.classList.contains('is-open') || document.documentElement.classList.contains('toy-grabbing')) {
          tile.classList.remove('is-tilting');
          tile.style.removeProperty('--rx'); tile.style.removeProperty('--ry');
          return;
        }
        const r = tile.getBoundingClientRect();
        const x = (px - r.left) / r.width - 0.5, y = (py - r.top) / r.height - 0.5;
        // big tiles tilt less, so nothing swings far
        const max = Math.max(2, 7 - r.width / 220);
        tile.style.setProperty('--ry', `${(x * 2 * max).toFixed(2)}deg`);
        tile.style.setProperty('--rx', `${(-y * 2 * max).toFixed(2)}deg`);
        tile.classList.add('is-tilting');
      };
      tile.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        px = e.clientX; py = e.clientY;
        if (!raf) raf = requestAnimationFrame(apply);
      });
      tile.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf); raf = 0;
        tile.classList.remove('is-tilting');
        tile.style.removeProperty('--rx'); tile.style.removeProperty('--ry');
      });
    });
  }

  // ---- Bubbles pop in as they scroll into view ----
  const pops = document.querySelectorAll('.bento > .tile');
  if (pops.length && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('pop-on');
    const po = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach((e, i) => {
        e.target.style.setProperty('--pop-delay', `${i * 70}ms`);
        e.target.classList.add('is-popped');
        po.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    pops.forEach(t => po.observe(t));
  }

  // ---- Clip-path reveal on the homepage card photos ----
  const media = document.querySelectorAll('.project-media');
  if (media.length && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('reveal-on');
    const io = new IntersectionObserver(entries => {
      // photos that arrive together wipe in one after another
      entries.filter(e => e.isIntersecting).forEach((e, i) => {
        e.target.style.transitionDelay = `${i * 90}ms`;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    media.forEach(m => io.observe(m));
  }

  // ---- Click momentum on the hardgoods cutouts ----
  const cutouts = document.querySelectorAll('.cutouts img');
  if (cutouts.length) {
    cutouts.forEach(img => {
      // the light gold panel moves to a wrapper so only the object itself spins
      const panel = document.createElement('span');
      panel.className = 'spin-panel';
      img.replaceWith(panel);
      panel.appendChild(img);
      img.closest('.cutouts').classList.add('spinny');
      img.draggable = false;

      const s = { a: 0, va: 0, y: 0, vy: 0, running: false, last: 0 };
      const step = now => {
        const dt = Math.min(0.033, (now - s.last) / 1000);
        s.last = now;
        // spin with friction, and a spring that pulls toward the nearest upright turn
        const rest = Math.round(s.a / 360) * 360;
        s.va += (-55 * (s.a - rest)) * dt;
        s.va *= Math.exp(-4.2 * dt);
        s.a += s.va * dt;
        // hop: gravity back down to the panel, with a small bounce
        s.vy += 2200 * dt;
        s.y += s.vy * dt;
        if (s.y > 0) { s.y = 0; s.vy = Math.abs(s.vy) > 120 ? -s.vy * 0.35 : 0; }
        img.style.transform = `translateY(${s.y.toFixed(1)}px) rotate(${s.a.toFixed(2)}deg)`;
        const settled = Math.abs(s.va) < 6 && Math.abs(s.a - rest) < 0.8 && s.y === 0 && s.vy === 0;
        if (settled) {
          s.a = 0; s.va = 0; s.running = false;
          img.style.transform = '';
          panel.classList.remove('is-spinning');
          return;
        }
        requestAnimationFrame(step);
      };

      panel.addEventListener('pointerdown', e => {
        const r = panel.getBoundingClientRect();
        const off = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);   // -1 left edge, 1 right edge
        // push harder the further from the middle you click; clicking again adds more
        s.va += (off >= 0 ? 1 : -1) * (420 + Math.abs(off) * 520);
        if (s.y > -4) s.vy = -340;
        panel.classList.add('is-spinning');
        if (!s.running) { s.running = true; s.last = performance.now(); requestAnimationFrame(step); }
      });
    });
  }
})();
