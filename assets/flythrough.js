// Site flythrough: the section is tall, its stage sticks to the screen, and
// scrolling moves a camera forward through panels placed along a 3D path:
// a title, about me, every project card on the page, skills, then the end.
// Skipped for people who ask for reduced motion; the normal page is below it.
(() => {
  const fly = document.getElementById('fly');
  if (!fly) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!CSS.supports('transform-style', 'preserve-3d')) return;

  const stage = fly.querySelector('.fly-stage');
  const world = fly.querySelector('.fly-world');
  const label = fly.querySelector('.fly-label');
  const bar = fly.querySelector('.fly-bar span');
  const skillsPanel = world.querySelector('.fly-skills');

  // One panel per project card, built from the cards themselves so they never drift apart
  document.querySelectorAll('.project-card').forEach(card => {
    const link = card.querySelector('.project-link');
    const img = card.querySelector('.project-media img');
    const title = card.querySelector('h3')?.textContent.trim() || '';
    const tag = card.querySelector('.project-tag')?.textContent.trim() || '';
    const cutout = !!card.querySelector('.project-media--cutout');

    const item = document.createElement('a');
    item.className = 'fly-item fly-project' + (cutout ? ' fly-project--cutout' : '');
    item.tabIndex = -1;
    item.dataset.label = title;
    if (link.tagName === 'A') {
      item.href = link.getAttribute('href');
    } else {
      // image-only projects open in the lightbox, same as their card
      item.href = '#projects';
      item.addEventListener('click', e => { e.preventDefault(); link.click(); });
    }
    const media = document.createElement('span');
    media.className = 'fly-media';
    const pic = document.createElement('img');
    pic.src = img.getAttribute('src');
    pic.alt = '';
    pic.loading = 'lazy';
    media.appendChild(pic);
    const name = document.createElement('span');
    name.className = 'fly-name';
    name.textContent = title;
    const kind = document.createElement('span');
    kind.className = 'fly-tag';
    kind.textContent = tag;
    item.append(media, name, kind);
    world.insertBefore(item, skillsPanel);
  });

  // Skills panel: the first few skills from the list below
  const ul = skillsPanel.querySelector('ul');
  [...document.querySelectorAll('.skills-list li')].slice(0, 5).forEach(li => {
    const chip = document.createElement('li');
    chip.textContent = li.textContent.split('—')[0].trim();
    ul.appendChild(chip);
  });

  const items = [...world.querySelectorAll('.fly-item')];
  const count = items.length;

  // Gold specks scattered through the whole tunnel give a sense of speed
  const specks = [];
  for (let i = 0; i < 160; i++) {
    const s = document.createElement('span');
    s.className = 'fly-speck';
    world.appendChild(s);
    specks.push({ el: s, u: Math.random() * 2 - 1, v: Math.random() * 2 - 1, d: Math.random() });
  }

  fly.hidden = false;
  fly.style.setProperty('--fly-count', count);

  let W, H, depth, spread, follow, passStart, passLen, path;
  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const phone = W < 700;
    depth = phone ? 900 : 1100;           // distance between panels
    spread = phone ? W * 0.3 : Math.min(W * 0.22, 320);
    follow = phone ? 0.3 : 0.5;          // how far the camera swings toward each panel
    passStart = phone ? -40 : 60;        // panels fade out as they slide past the camera
    passLen = phone ? 200 : 280;
    // Weave left and right; the title and the end sit dead centre
    path = items.map((_, i) => {
      const side = i === 0 || i === count - 1 ? 0 : (i % 2 ? -1 : 1);
      return {
        x: side * spread,
        y: Math.sin(i * 1.7) * (phone ? 24 : 40),
        z: -i * depth,
        turn: -side * (phone ? 8 : 14)
      };
    });
    items.forEach((el, i) => {
      const p = path[i];
      el.style.transform = `translate3d(${p.x}px, ${p.y}px, ${p.z}px) rotateY(${p.turn}deg) translate(-50%, -50%)`;
    });
    specks.forEach(s => {
      const z = 600 - s.d * (count * depth + 1200);
      s.z = z;
      s.el.style.transform = `translate3d(${s.u * W * 1.1}px, ${s.v * H * 0.9}px, ${z}px)`;
    });
  };

  // Scroll position → camera distance along the path
  let target = 0, cam = 0, running = false, lastLabel = '';
  const readScroll = () => {
    const r = fly.getBoundingClientRect();
    const total = fly.offsetHeight - innerHeight;
    target = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
  };

  const pathAt = (pos, key) => {
    const i = Math.min(count - 2, Math.max(0, Math.floor(pos)));
    const t = Math.min(1, Math.max(0, pos - i));
    const e = t * t * (3 - 2 * t);
    return path[i][key] * (1 - e) + path[i + 1][key] * e;
  };

  const render = () => {
    const pos = cam * (count - 1);        // which panel we're at, fractional
    const camZ = pos * depth;
    // The camera drifts part way toward each panel so they slide past to one side
    const camX = pathAt(pos, 'x') * follow;
    const camY = pathAt(pos, 'y') * follow;
    const yaw = pathAt(pos, 'turn') * -0.35;
    world.style.transform = `rotateY(${yaw}deg) translate3d(${-camX}px, ${-camY}px, ${camZ}px)`;

    // the panel in focus: the next one ahead once the current one starts sliding past
    const nearest = Math.min(count - 1, Math.max(0, Math.ceil(pos - 0.15)));
    items.forEach((el, i) => {
      const rel = path[i].z + camZ;          // < 0 ahead of the camera, > 0 behind
      // fade in out of the distance, then fade out as it passes beside the camera
      let o;
      if (rel < -depth * 1.9) o = 0;
      else if (rel < -depth * 0.6) o = (rel + depth * 1.9) / (depth * 1.3);
      else if (rel < passStart) o = 1;
      else o = Math.max(0, 1 - (rel - passStart) / passLen);
      // keep the title on its own until the flight starts
      if (i > 0 && pos < 0.6) o *= 0.08 + pos * 1.5;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o < 0.01 ? 'hidden' : '';
      el.classList.toggle('is-near', rel > -depth * 0.6 && rel < 120 && o > 0.6);
    });
    specks.forEach(s => {
      const rel = s.z + camZ;
      // hide specks once they pass the camera or are too far off to read
      s.el.style.opacity = rel > 300 || rel < -4200 ? 0 : 1;
    });

    const text = items[nearest].dataset.label || '';
    if (text !== lastLabel) { label.textContent = text; lastLabel = text; }
    bar.style.transform = `scaleX(${cam.toFixed(4)})`;
    fly.classList.toggle('is-started', cam > 0.01);
  };

  const tick = () => {
    const diff = target - cam;
    cam += diff * 0.14;
    if (Math.abs(diff) < 0.0002) cam = target;
    render();
    if (cam !== target) requestAnimationFrame(tick);
    else running = false;
  };
  const kick = () => {
    readScroll();
    if (!running) { running = true; requestAnimationFrame(tick); }
  };

  // Only listen while the flythrough is on screen
  let active = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !active) { active = true; addEventListener('scroll', kick, { passive: true }); kick(); }
    if (!e.isIntersecting && active) { active = false; removeEventListener('scroll', kick); }
  }).observe(fly);

  addEventListener('resize', () => { layout(); kick(); });
  layout();
  readScroll();
  cam = target;
  render();
})();
