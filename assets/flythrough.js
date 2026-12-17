// Site flythrough: the homepage laid out on a long 3D runway.
// The section is tall and its stage sticks to the screen. Scrolling moves the
// camera along the runway; the runway bends up into a wall in the distance.
// Each project sits on the runway (hardgoods stand up on it), and its
// description floats at the side of the screen, tied to it by a thin line.
// Built from the cards on the page, so it stays in sync with them.
// Skipped for people who ask for reduced motion; the normal page is below it.
(() => {
  const fly = document.getElementById('fly');
  if (!fly) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!CSS.supports('transform-style', 'preserve-3d')) return;

  const stage = fly.querySelector('.fly-stage');
  const floor = fly.querySelector('.fly-floor');
  const labelsBox = fly.querySelector('.fly-labels');
  const lines = fly.querySelector('.fly-lines');
  const indexList = fly.querySelector('.fly-index');
  const orbits = fly.querySelector('.fly-orbits');
  const poly = fly.querySelector('.fly-poly');
  const NS = 'http://www.w3.org/2000/svg';

  const el = (tag, cls, parent, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const pad = n => String(n).padStart(2, '0');

  // ---------- Content, read from the page ----------
  const sections = [];
  const sectionOf = {};
  const addSection = (id, name) => {
    const s = { id, name, rows: [] };
    sections.push(s);
    sectionOf[id] = s;
    return s;
  };

  const aboutText = document.querySelector('.about-text p')?.textContent.trim() || '';
  addSection('about', 'about me');

  const cards = [...document.querySelectorAll('.project-card')].map(card => {
    const link = card.querySelector('.project-link');
    return {
      link,
      cat: card.dataset.category,
      title: card.querySelector('h3')?.textContent.trim() || '',
      desc: card.querySelector('.project-body p')?.textContent.trim() || '',
      img: card.querySelector('.project-media img')?.getAttribute('src'),
      cutout: !!card.querySelector('.project-media--cutout'),
      href: link.tagName === 'A' ? link.getAttribute('href') : null
    };
  });
  cards.forEach(c => { if (!sectionOf[c.cat]) addSection(c.cat, c.cat); });
  const skills = [...document.querySelectorAll('.skills-list li')].map(li => li.textContent.split('—')[0].trim());
  addSection('skills', 'skills');

  // ---------- Runway layout ----------
  // The runway is a chain of flat strips ("rows"). Each row has a depth in px,
  // belongs to a section, and holds whatever sits on it.
  const rows = [];
  let outro = null;
  const tags = [];              // things with a side description
  let count = 0;

  const makeRow = (section, depth, cls = '') => {
    const row = el('div', 'fly-row ' + cls, floor);
    row.dataset.section = section.id;
    row.style.height = depth + 'px';
    el('span', 'fly-rail fly-rail--l', row);
    el('span', 'fly-rail fly-rail--r', row);
    const r = { el: row, depth, section, stand: cls.includes('stand') };
    rows.push(r);
    section.rows.push(r);
    return r;
  };

  const goTo = c => {
    if (c.href) location.href = c.href;
    else c.link.click();                  // project can opens its lightbox
  };

  const shortPath = href => href.replace(/index\.html(#.*)?$/, '$1').replace(/\.html$/, '');

  const makeTag = (r, anchorParent, side, data) => {
    count++;
    const anchor = el('span', 'fly-anchor fly-anchor--' + side, anchorParent);
    const label = el('a', 'fly-label fly-label--' + side, labelsBox);
    label.href = data.href;
    label.tabIndex = -1;
    if (data.onClick) label.addEventListener('click', e => { e.preventDefault(); data.onClick(); });
    el('span', 'fly-label-meta', label, `${pad(count)} / ${data.meta}`);
    const title = el('span', 'fly-label-title', label, data.title);
    if (data.desc) el('span', 'fly-label-desc', label, data.desc);
    if (data.path) el('span', 'fly-label-path', label, data.path);
    const path = document.createElementNS(NS, 'path');
    lines.appendChild(path);
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', 2.5);
    lines.appendChild(dot);
    tags.push({ anchor, label, title, side, row: r, path, dot, y: 0, show: 0 });
  };

  const sectionTitle = (s, i, sub) => {
    const r = makeRow(s, 240, 'fly-row--title');
    el('span', 'fly-row-num', r.el, `${pad(i + 1)} ——`);
    el('h2', 'fly-row-title', r.el, s.name);
    el('span', 'fly-row-sub', r.el, sub);
  };

  const flatCard = (parent, c) => {
    const a = el('a', 'fly-card' + (c.cutout ? ' fly-card--cutout' : ''), parent);
    a.href = c.href || '#projects';
    a.tabIndex = -1;
    if (!c.href) a.addEventListener('click', e => { e.preventDefault(); goTo(c); });
    const m = el('span', 'fly-card-media', a);
    const img = el('img', '', m);
    img.src = c.img; img.alt = ''; img.loading = 'lazy';
    el('span', 'fly-card-name', a, c.title);
    return a;
  };

  // Lead-in so the runway already runs under the camera at the start
  makeRow(sections[0], 700, 'fly-row--lead');

  // Start line: the title painted across the runway
  {
    const r = makeRow(sections[0], 460, 'fly-row--start');
    el('span', 'fly-row-num', r.el, 'ethan saunders · portfolio');
    el('h2', '', r.el, 'fly through my work');
    const sub = el('span', 'fly-row-sub', r.el, 'scroll to fly ');
    el('span', '', sub, '↓');
  }

  sections.forEach((s, si) => {
    if (s.id === 'about') {
      sectionTitle(s, si, 'creative technology & design');
      const r = makeRow(s, 300);
      const box = el('div', 'fly-panel fly-about', r.el);
      const img = el('img', '', box); img.src = 'assets/ethan-photo.jpg'; img.alt = '';
      const txt = el('div', '', box);
      el('strong', '', txt, 'ethan saunders');
      el('p', '', txt, 'CU Boulder. Part builder, part designer, part systems thinker.');
      makeTag(r, box, 'left', { meta: 'about', title: 'about me', desc: aboutText.split('. ').slice(0, 1).join('. ') + '.', href: '#about', path: '#about' });
      makeRow(s, 140, 'fly-row--gap');
      return;
    }
    if (s.id === 'skills') {
      sectionTitle(s, si, `${skills.length} things I work with`);
      const r = makeRow(s, 260);
      const box = el('div', 'fly-panel fly-skills', r.el);
      skills.forEach(k => el('span', 'fly-chip', box, k));
      makeTag(r, box, 'right', { meta: 'skills', title: 'skills', desc: skills.slice(0, 3).join(' · '), href: '#skills', path: '#skills' });
      makeRow(s, 200, 'fly-row--gap');
      // Outro: the runway fades into the page colour, and the camera tilts down onto it to land on the page below
      // (short strips, so the colour blend follows the ombre closely)
      for (let i = 0; i < 6; i++) {
        const r = makeRow(s, 250, 'fly-row--outro');
        if (!outro) outro = r;
        r.outro = true;
      }
      return;
    }
    const list = cards.filter(c => c.cat === s.id);
    sectionTitle(s, si, `${list.length} project${list.length === 1 ? '' : 's'}`);
    if (s.id === 'hardgoods') {
      // Physical things stand up on the runway, two to a row
      for (let i = 0; i < list.length; i += 2) {
        const r = makeRow(s, 380, 'fly-row--stand');
        const pair = list.slice(i, i + 2);
        pair.forEach((c, j) => {
          const side = pair.length === 1 ? 'mid' : (j ? 'right' : 'left');
          el('span', 'fly-object-base fly-object--' + side, r.el);
          const st = el('a', 'fly-stand fly-object fly-object--' + side, r.el);
          st.href = c.href; st.tabIndex = -1;
          const img = el('img', '', st); img.src = c.img; img.alt = ''; img.loading = 'lazy';
          makeTag(r, st, side === 'right' ? 'right' : 'left', { meta: s.id, title: c.title, desc: c.desc, href: c.href, path: shortPath(c.href) });
        });
      }
    } else {
      // Two cards to a row inside an outlined panel
      for (let i = 0; i < list.length; i += 2) {
        const r = makeRow(s, 270, 'fly-row--cards');
        const one = list.length - i === 1;
        const grid = el('div', 'fly-grid' + (one ? ' fly-grid--one' : ''), r.el);
        list.slice(i, i + 2).forEach((c, j) => {
          const a = flatCard(grid, c);
          const side = one ? (si % 2 ? 'right' : 'left') : (j ? 'right' : 'left');
          makeTag(r, a, side, {
            meta: s.id, title: c.title, desc: c.desc, href: c.href || '#projects',
            onClick: c.href ? null : () => goTo(c),
            path: c.href ? shortPath(c.href) : 'opens in viewer'
          });
        });
      }
    }
    makeRow(s, 160, 'fly-row--gap');
  });

  // Ruler ticks along both edges, like a measured track
  let s0 = 0;
  rows.forEach(r => {
    r.start = s0;
    s0 += r.depth;
    if (r.outro) return;
    for (let t = Math.ceil(r.start / 200) * 200; t < s0; t += 200) {
      const y = r.depth - (t - r.start);
      ['l', 'r'].forEach(side => {
        const tick = el('span', 'fly-tick fly-tick--' + side, r.el, String(t).padStart(4, '0'));
        tick.style.top = y + 'px';
      });
    }
  });
  const total = s0;

  // One continuous ombre down the whole runway, teal to gold like the header:
  // each section's shade sits at its middle and blends smoothly into the next,
  // so a strip is the same colour far away as it is up close.
  const shades = { about: '#0b2e3a', tools: '#174a50', games: '#2f6f73', designs: '#8c8c62', hardgoods: '#c9a96a', skills: '#f0c27a' };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const stops = sections.map(sec => {
    const a = sec.rows[0].start, b = sec.rows[sec.rows.length - 1].start + sec.rows[sec.rows.length - 1].depth;
    return { at: (a + b) / 2, rgb: hex(shades[sec.id] || '#2f6f73') };
  });
  // the last section blends into the page colour just before the landing spot
  stops[stops.length - 1].at = Math.min(stops[stops.length - 1].at, outro.start - 150);
  stops.push({ at: outro.start + 200, rgb: hex('#102019') });
  stops.sort((x, y) => x.at - y.at);
  const colorAt = pos => {
    if (pos <= stops[0].at) return stops[0].rgb;
    for (let i = 1; i < stops.length; i++) {
      if (pos <= stops[i].at) {
        const t = (pos - stops[i - 1].at) / (stops[i].at - stops[i - 1].at);
        const e = t * t * (3 - 2 * t);
        return stops[i - 1].rgb.map((v, k) => Math.round(v + (stops[i].rgb[k] - v) * e));
      }
    }
    return stops[stops.length - 1].rgb;
  };
  const css = c => `rgb(${c.join(',')})`;
  rows.forEach(r => {
    const near = colorAt(r.start), far = colorAt(r.start + r.depth), mid = colorAt(r.start + r.depth / 2);
    r.el.style.setProperty('--row', css(mid));
    r.el.style.setProperty('--row-bg', `linear-gradient(to top, ${css(near)}, ${css(far)})`);
    const lum = (0.299 * mid[0] + 0.587 * mid[1] + 0.114 * mid[2]) / 255;
    r.el.style.setProperty('--row-ink', lum > 0.5 ? '#102019' : '#fff');
  });

  // Section index (bottom left)
  const indexItems = sections.map((s, i) => {
    const li = el('li', '', indexList);
    el('span', 'fly-index-num', li, pad(i + 1));
    el('span', '', li, s.name);
    return li;
  });

  // ---------- Background: orbit lines and a slowly turning wireframe ----------
  const orbitEls = [];
  [[-0.15, 0.55, 0.62], [-0.2, 0.6, 0.85], [1.15, 0.5, 0.6], [1.22, 0.55, 0.9], [1.1, 0.45, 1.15]].forEach(([cx, cy, r]) => {
    const c = document.createElementNS(NS, 'ellipse');
    orbits.appendChild(c);
    orbitEls.push({ c, cx, cy, r });
  });
  const g = (1 + Math.sqrt(5)) / 2;     // icosahedron
  const V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const E = [];
  V.forEach((a, i) => V.forEach((b, j) => {
    if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 2.1) E.push([i, j]);
  }));
  const polyPath = document.createElementNS(NS, 'path');
  poly.appendChild(polyPath);
  const drawPoly = ang => {
    const ca = Math.cos(ang), sa = Math.sin(ang), cb = Math.cos(ang * 0.6 + 0.5), sb = Math.sin(ang * 0.6 + 0.5);
    const P = V.map(([x, y, z]) => {
      const x1 = x * ca - z * sa, z1 = x * sa + z * ca;
      const y1 = y * cb - z1 * sb;
      return [50 + x1 * 22, 50 + y1 * 22];
    });
    polyPath.setAttribute('d', E.map(([i, j]) => `M${P[i][0].toFixed(1)} ${P[i][1].toFixed(1)}L${P[j][0].toFixed(1)} ${P[j][1].toFixed(1)}`).join(''));
  };

  fly.hidden = false;

  // ---------- Camera ----------
  let W, H, isPhone, camH, pitch, bendAt, radius, startS, endS, labelW;
  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    isPhone = W < 700;
    floor.style.setProperty('--rw', (isPhone ? 560 : 760) + 'px');
    stage.style.perspective = (isPhone ? 620 : 900) + 'px';
    camH = isPhone ? 420 : 330;        // eye height above the runway
    pitch = isPhone ? 32 : 30;         // looking down, degrees
    bendAt = isPhone ? 1500 : 1700;    // where the runway starts to curve up
    radius = isPhone ? 900 : 1100;
    labelW = isPhone ? W - 32 : Math.max(170, Math.min(250, (W - 700) / 2));
    labelsBox.style.setProperty('--label-w', labelW + 'px');
    startS = 700 - (isPhone ? 260 : 200);
    endS = outro.start + 1050;         // over the middle of the outro, where it's all page colour
    fly.style.height = Math.round((endS - startS) * 0.6 + H) + 'px';
    lines.setAttribute('viewBox', `0 0 ${W} ${H}`);
    orbits.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const big = Math.max(W, 700);
    orbitEls.forEach(o => {
      o.c.setAttribute('cx', o.cx * W); o.c.setAttribute('cy', o.cy * H);
      o.c.setAttribute('rx', o.r * big); o.c.setAttribute('ry', o.r * big * 0.92);
    });
  };

  let target = 0, cam = 0, running = false;
  const readScroll = () => {
    const r = fly.getBoundingClientRect();
    const span = fly.offsetHeight - innerHeight;
    target = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
  };

  const render = () => {
    const camS = startS + (endS - startS) * cam;
    // Landing: over the last stretch the camera tilts to look straight down at the
    // page-coloured runway, and everything around it fades, so the map turns into the page
    const lt = Math.min(1, Math.max(0, (cam - 0.74) / 0.18));   // done before the section ends, even mid-scroll
    const land = lt * lt * (3 - 2 * lt);
    floor.style.transform = `rotateX(${-(pitch + (90 - pitch) * land)}deg)`;
    stage.style.setProperty('--deco', (1 - land).toFixed(3));

    // Lay out the strips: flat near the camera, then curving up into a wall
    let fwd = null, up = 0;
    rows.forEach(r => {
      if (fwd === null) fwd = r.start - camS;
      const mid = fwd + r.depth / 2;
      const phi = Math.min(Math.PI / 2, Math.max(0, (mid - bendAt) / radius));
      const visible = fwd + r.depth > -camH * 0.3 && up < 2600;
      r.phi = phi; r.fwd = fwd; r.vis = visible;
      r.el.style.visibility = visible ? '' : 'hidden';
      if (visible) {
        // standing objects fade as the camera reaches them
        if (r.stand) r.el.style.setProperty('--near', Math.max(0, Math.min(1, (fwd + 60) / 260)).toFixed(3));
        r.el.style.transform = `translate3d(0, ${(camH - up).toFixed(1)}px, ${(-fwd).toFixed(1)}px) rotateX(${(90 - phi * 180 / Math.PI).toFixed(2)}deg)`;
      }
      fwd += r.depth * Math.cos(phi);
      up += r.depth * Math.sin(phi);
    });

    // Side descriptions follow their item on screen
    const sr = stage.getBoundingClientRect();
    const placed = { left: [], right: [] };
    tags.forEach(tg => {
      let want = false;
      if (tg.row.vis && tg.row.phi < 0.5 && tg.row.fwd > -80) {
        const b = tg.anchor.getBoundingClientRect();
        tg.ax = b.left - sr.left; tg.ay = b.top - sr.top;
        // only items in the middle band of the screen get a description, so it never crowds
        want = isPhone ? tg.ay > H * 0.3 && tg.ay < H * 0.75 : tg.ay > H * 0.2 && tg.ay < H * 0.74;
      }
      tg.want = want;
      if (want) placed[tg.side].push(tg);
    });
    if (isPhone) {
      // Phones get one description at a time, across the top, for the item nearest the middle
      const all = placed.left.concat(placed.right);
      tags.forEach(tg => { tg.want = false; });
      const pick = all.sort((a, b) => Math.abs(a.ay - H * 0.55) - Math.abs(b.ay - H * 0.55))[0];
      if (pick) { pick.want = true; pick.y = 64; }
    } else {
      ['left', 'right'].forEach(side => {
        let minY = 70;
        const maxY = H - (side === 'left' ? 190 : 90);   // keep clear of the section index
        placed[side].sort((a, b) => a.ay - b.ay).forEach(tg => {
          const h = tg.label.offsetHeight || 80;
          const y = Math.max(minY, tg.ay - 18);
          if (y + h > maxY) { tg.want = false; return; }   // no room: skip rather than overlap
          tg.y = y;
          minY = y + h + 16;
        });
      });
    }
    tags.forEach(tg => {
      tg.show += ((tg.want ? 1 : 0) - tg.show) * 0.25;
      const o = tg.show * (1 - land) < 0.02 ? 0 : tg.show * (1 - land);
      tg.label.style.opacity = o.toFixed(3);
      tg.label.style.visibility = o ? 'visible' : 'hidden';
      tg.path.style.opacity = tg.dot.style.opacity = o.toFixed(3);
      if (!o) return;
      tg.label.style.transform = `translateY(${tg.y.toFixed(1)}px)`;
      // the line leaves from just past the title text
      const tw = tg.title.offsetWidth;
      let lx = tg.side === 'left' ? 24 + 12 + tw + 8 : W - 24 - 12 - tw - 8;
      let ly = tg.y + tg.title.offsetTop + tg.title.offsetHeight / 2;
      if (isPhone) { lx = W / 2; ly = tg.y + tg.label.offsetHeight + 4; }
      const mx = (lx + tg.ax) / 2;
      tg.path.setAttribute('d', `M${lx.toFixed(1)} ${ly.toFixed(1)}C${mx.toFixed(1)} ${ly.toFixed(1)} ${mx.toFixed(1)} ${tg.ay.toFixed(1)} ${tg.ax.toFixed(1)} ${tg.ay.toFixed(1)}`);
      tg.dot.setAttribute('cx', tg.ax.toFixed(1)); tg.dot.setAttribute('cy', tg.ay.toFixed(1));
    });

    // Section index
    const focus = camS + (isPhone ? 900 : 800);
    let current = 0;
    rows.forEach(r => { if (r.start <= focus) current = sections.indexOf(r.section); });
    indexItems.forEach((li, i) => li.classList.toggle('is-active', i === current));
    orbitEls.forEach((o, i) => o.c.setAttribute('transform', `rotate(${(cam * (i % 2 ? -40 : 40)).toFixed(2)} ${o.cx * W} ${o.cy * H})`));
    drawPoly(cam * 9);
    fly.classList.toggle('is-started', cam > 0.004);
  };

  const settling = () => tags.some(tg => Math.abs((tg.want ? 1 : 0) - tg.show) > 0.02);
  const tick = () => {
    const diff = target - cam;
    cam += diff * 0.2;
    if (Math.abs(diff) < 0.00005) cam = target;
    render();
    if (cam !== target || settling()) requestAnimationFrame(tick);
    else running = false;
  };
  const kick = () => {
    readScroll();
    if (!running) { running = true; requestAnimationFrame(tick); }
  };

  let listening = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !listening) { listening = true; addEventListener('scroll', kick, { passive: true }); kick(); }
    if (!e.isIntersecting && listening) { listening = false; removeEventListener('scroll', kick); }
  }).observe(fly);

  addEventListener('resize', () => { layout(); kick(); });
  layout();
  readScroll();
  cam = target;
  render();
  kick();
})();
