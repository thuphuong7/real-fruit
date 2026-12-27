'use strict';
const $ = (s) => document.querySelector(s);
const stage = $('#stage'),
  product = $('#product'),
  picker = $('#picker');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const flavors = [
  {
    key: 'mango',
    name: 'Mango Rush',
    pieces: ['slice', 'cube', 'cheek', 'cube', 'whole'],
    hue: 0,
    ink: '#ffad00',
    bg: '#ff9e10',
  },
  {
    key: 'lime',
    name: 'Lime Twist',
    pieces: ['wedge', 'half', 'half', 'wedge', 'green'],
    hue: 52,
    ink: '#83ef19',
    bg: '#89d725',
  },
  {
    key: 'berry',
    name: 'Berry Pop',
    pieces: ['split', 'strawberry', 'strawberry', 'split', 'split'],
    hue: -61,
    ink: '#ff265c',
    bg: '#f95672',
  },
];
const imageURL = (key) => 'art/' + key + '.webp';
let index = 0,
  progress = 0,
  ready = false,
  shot = 0,
  swipe,
  sound,
  enabled = false;
const clamp = (x) => Math.min(1, Math.max(0, x));
const random = (min, max) => min + Math.random() * (max - min);
const ease = 'cubic-bezier(.17,.78,.22,1)';
const animate = (el, frames, duration, delay = 0) => {
  if (!motion.matches) el.animate(frames, { duration, delay, easing: ease, fill: 'backwards' });
};
// x, y, width and rotation per layer. The last three columns recompose the scene in portrait.
const layers = [
  [0, 26, 19, 13.4, 206, 0, 3, 16, 41, 24],
  [1, 26, 63, 6.1, -13, 0, 6, 20, 66, 13],
  [2, 71, 68, 17, -17, 0, 6, 83, 63, 31],
  [3, 78, 23, 7.6, 21, 0, 3, 86, 15, 14],
  [4, 1, 72, 16, 116, 7, 2, -3, 73, 23],
  ['curl', 68, 16, 7.3, -13, 0, 3, 29, 14, 15],
  ['leaf', 93, 73, 11, 82, 3, 3, 97, 76, 22],
  ['curl', 2, 32, 10, 62, 4, 3, 0, 52, 15],
  ['water', 40, 54, 23, -12, 0, 2, 36, 52, 38],
  ['water', 60, 43, 24, 169, 0, 2, 69, 43, 38],
];
const pieces = layers.map(([item, x, y, w, a, blur, layer, sx, sy, sw], i) => {
  const el = document.createElement('div'),
    img = new Image();
  el.className = 'piece ' + item;
  el.style.cssText =
    '--x:' +
    x +
    '%;--y:' +
    y +
    '%;--w:min(' +
    w +
    'vw,' +
    w * 1.82 +
    'vh);--a:' +
    a +
    'deg;--blur:' +
    blur +
    'px;--layer:' +
    layer +
    ';--sx:' +
    sx +
    '%;--sy:' +
    sy +
    '%;--sw:' +
    sw +
    'vw;--duration:' +
    (4 + (i % 4) * 0.68) +
    's;--delay:-' +
    i * 1.75 +
    's;--z:' +
    layer / 5 +
    ';--dx:' +
    (x - 50) * 0.58 +
    'vw;--dy:' +
    (y < 50 ? -30 : 22) +
    'vh';
  if (typeof item === 'string') img.src = imageURL(item);
  img.alt = '';
  el.append(img);
  $('#fruits').append(el);
  return { el, img, item };
});
for (let i = 0; i < 46; i++) {
  const b = document.createElement('span'),
    side = i % 2 ? -1 : 1;
  b.className = 'bubble';
  b.style.cssText =
    'left:' +
    (50 + side * random(7, i < 36 ? 24 : 41)) +
    '%;top:' +
    random(19, 79) +
    '%;--d:' +
    random(3, i % 5 ? 10 : 19) +
    'px;animation-delay:-' +
    random(0, 8) +
    's';
  $('#sparks').append(b);
}
function menu(show) {
  picker.hidden = !show;
  $('#flavors').setAttribute('aria-expanded', show);
}
flavors.forEach((f, i) => {
  const button = document.createElement('button');
  button.innerHTML =
    '<img alt="" src="' + imageURL(f.key + '-clean') + '">' + f.key[0].toUpperCase() + f.key.slice(1);
  button.onclick = () => {
    choose(i);
    $('#flavors').focus({ preventScroll: true });
  };
  picker.append(button);
  f.pieces.forEach((name) => {
    new Image().src = imageURL(name);
  });
});
function reset() {
  cancelAnimationFrame(shot);
  attempt++;
  pending = false;
  clearBurst();
  shot = 0;
  $('#prompt').inert = !ready;
  const layer = $('#stage > canvas');
  layer.getContext('2d').clearRect(0, 0, layer.width, layer.height);
  stage.classList.remove('open', 'replay');
  $('#pull').textContent = 'Pull the tab';
  product.setAttribute('aria-label', ready ? 'Open the can' : 'View the pull tab');
  $('#status').textContent = '';
}
function choose(next, dir = 1, initial = false) {
  menu(false);
  if (index === next && !initial) {
    if (progress > 0) travel(false);
    return;
  }
  reset();
  lean(0);
  index = (next + flavors.length) % flavors.length;
  const f = flavors[index];
  stage.dataset.flavor = f.key;
  $('meta[name="theme-color"]').content = f.bg;
  [...picker.children].forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  $('#number').textContent = '0' + (index + 1);
  $('#name').textContent = f.name;
  $('h1 .sr').textContent = f.name;
  $('h1 text').textContent = f.key.toUpperCase();
  if (!initial) {
    const old = $('.can:not(.outgoing)').cloneNode();
    if (!motion.matches && progress < 0.2) {
      old.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      product.prepend(old);
      old.className = 'can outgoing';
      old.animate(
        [
          { transform: 'none' },
          { transform: 'translateX(' + -dir * 80 + 'vw) rotate(' + -dir * 55 + 'deg)', opacity: 0 },
        ],
        { duration: 470, easing: 'ease-in', fill: 'forwards' },
      ).onfinish = () => old.remove();
    }
    if (progress > 0.02) travel(false);
    if (enabled) fizz(false);
  }
  const can = $('.can:not(.outgoing)');
  can.src = imageURL(f.key + '-clean');
  renderCan(viewAngle);
  if (progress < 0.2 && scrollY < stage.clientHeight * 0.2)
    animate(
      $('.pack'),
      [
        {
          transform:
            'translate3d(' + dir * (initial ? 10 : 78) + 'vw,10vh,0) rotate(' + dir * 37 + 'deg)',
          opacity: 0,
        },
        { opacity: 1, offset: 0.36 },
        { transform: 'none', opacity: 1 },
      ],
      850,
    );
  animate(
    $('h1 svg'),
    [
      { opacity: 0, transform: 'translateX(' + dir * 26 + '%)' },
      { opacity: 1, transform: 'none' },
    ],
    650,
  );
  pieces.forEach(({ el, img, item }, i) => {
    if (typeof item === 'number') img.src = imageURL(f.pieces[item]);
    animate(
      el,
      [
        {
          translate: dir * (18 + i * 4) + 'vw ' + (i % 2 ? 24 : -24) + 'vh',
          rotate: dir * 135 + 'deg',
          opacity: 0,
        },
        { translate: '0 0', rotate: '0deg', opacity: 1 },
      ],
      710 + 24 * i,
      28 * i,
    );
  });
}
function travel(down) {
  menu(false);
  window.scrollTo({
    top: down ? document.documentElement.scrollHeight : 0,
    behavior: motion.matches ? 'instant' : 'smooth',
  });
}
// Scroll remains native. Only the camera follows the scroll position with
// damping, so the trackpad, wheel, keys and touch share the same timeline.
const lidStop = 0.85;
const rig = $('#rig');
let travelRange,
  travelPixels,
  target = 0,
  cameraFrame = 0,
  previousTime = 0,
  velocity = 0;
const segment = (start, end, x) => {
  const u = clamp((x - start) / (end - start));
  return u * u * (3 - 2 * u);
};
function measure() {
  const h = stage.clientHeight,
    w = stage.clientWidth;
  travelRange = Math.max(1, $('#journey').clientHeight - h);
  const start = w > h ? 48 : 50;
  const zoom = w > h ? 1.45 : w / h <= 0.75 ? 1.85 : 1.75;
  travelPixels = (0.47 - start / 100) * h + rig.offsetHeight * zoom * 0.484;
  stage.style.setProperty('--center', start + '%');
  rig.style.setProperty('--zoom', zoom - 1);
}
function paintCamera() {
  const p = motion.matches ? Math.round(progress) : progress;
  const t = segment(0, lidStop, p);
  const rise = segment(0.29, lidStop, p);
  stage.style.setProperty('--p', t);
  stage.style.setProperty('--rise', rise);
  stage.style.setProperty('--interaction', 1 - segment(0, 0.29, p));
  stage.style.setProperty('--turn', 1 - segment(0.01, 0.49, p));
  rig.style.setProperty('--travel', travelPixels * t + 'px');
  $('#scroll').style.pointerEvents = t > 0.072 && p < lidStop ? 'none' : 'auto';
  if (rise && !viewAngle) {
    $('.pack')
      .getAnimations()
      .forEach((a) => a.cancel());
    document.querySelectorAll('.outgoing').forEach((el) => el.remove());
  }
  renderCan(rise);
  const was = ready;
  ready = p >= lidStop;
  if (was !== ready) {
    stage.classList.toggle('ready', ready);
    $('#scroll').title = $('#scroll span:last-child').textContent = ready
      ? 'Back to flavors'
      : 'Scroll to open';
    $('#jump').textContent = ready ? 'Back to flavors' : 'Pop the can';
    reset();
  }
}
function follow(now) {
  cameraFrame = 0;
  // Analytic critically damped spring, independent of refresh rate.
  const dt = Math.min(0.064, Math.max(0.001, (now - previousTime) / 1000));
  previousTime = now;
  const rate = 18,
    offset = progress - target,
    decay = Math.exp(-rate * dt);
  const delta = (velocity + rate * offset) * dt;
  progress = clamp(target + (offset + delta) * decay);
  velocity = (velocity - rate * delta) * decay;
  if (motion.matches || (Math.abs(target - progress) < 0.00045 && Math.abs(velocity) < 0.01)) {
    progress = target;
    velocity = 0;
  } else cameraFrame = requestAnimationFrame(follow);
  paintCamera();
}
function trackScroll() {
  target = clamp(scrollY / travelRange);
  if (!cameraFrame) {
    previousTime = performance.now();
    cameraFrame = requestAnimationFrame(follow);
  }
}
function sync() {
  measure();
  cancelAnimationFrame(cameraFrame);
  cameraFrame = 0;
  velocity = 0;
  progress = target = clamp(scrollY / travelRange);
  paintCamera();
}
addEventListener('scroll', trackScroll, { passive: true });
motion.addEventListener('change', sync);
addEventListener('resize', () => {
  measure();
  trackScroll();
  if (shot || pending) reset();
});
$('#flavors').onclick = () => {
  menu(picker.hidden);
  if (!picker.hidden) picker.children[index].focus({ preventScroll: true });
};
addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#flavors,#picker')) menu(false);
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('#flavors,#picker')) menu(false);
});
$('#info').onclick = () => $('dialog').showModal();
$('#close').onclick = () => $('dialog').close();
$('dialog').onclick = (e) => {
  const r = $('dialog').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    $('dialog').close();
};
$('.logo').onclick = () => travel(false);
$('#scroll').onclick = $('#jump').onclick = () => travel(!ready);
$('#next').onclick = () => choose(index + 1);
$('#prev').onclick = () => choose(index - 1, -1);
document.addEventListener('keydown', (e) => {
  if ($('dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape' && !picker.hidden) {
    menu(false);
    $('#flavors').focus();
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    const d = e.key === 'ArrowRight' ? 1 : -1;
    if (!picker.hidden) {
      const pos = [...picker.children].indexOf(document.activeElement);
      picker.children[(pos + d + flavors.length) % flavors.length].focus();
    } else choose(index + d, d);
  }
});
// Keep the hit area still as the artwork tilts. A short tap is still a
// shortcut to the lid. Swipes starting outside the can switch flavors.
let ignoreClick = 0;
function lean(degrees, scale = 1) {
  product.style.setProperty('--lean', degrees + 'deg');
  product.style.setProperty('--lift', scale - 1);
  $('#ground').style.translate = -degrees * 0.17 + '% 0';
}
function hoverCan(e) {
  if (motion.matches || progress > 0.25 || e.pointerType !== 'mouse' || swipe) return;
  const position = clamp((e.clientX - innerWidth / 2) / product.offsetWidth + 0.5);
  lean(-26 + 26 * position ** 2.3, 1.055);
}
product.addEventListener('pointerenter', hoverCan);
product.addEventListener('pointerleave', () => {
  if (!swipe?.onCan) lean(0);
});
stage.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest('nav,header,footer,#prompt')) return;
  const onCan = !motion.matches && progress < 0.25 && product.contains(e.target);
  swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, onCan, dragging: false };
  if (onCan) product.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (motion.matches) return;
  if (swipe?.onCan && swipe.id === e.pointerId) {
    const dx = e.clientX - swipe.x;
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - swipe.y)) swipe.dragging = true;
    if (swipe.dragging) {
      product.classList.add('turning');
      const direction = Math.max(-1, Math.min(1, dx / (product.offsetWidth * 0.53)));
      lean(-14 + direction * 19, 1.045);
      stage.style.setProperty('--glint', 50 - 32 * direction + '%');
    }
    return;
  }
  if (e.pointerType !== 'mouse') return;
  if (product.contains(e.target)) hoverCan(e);
  const dx = e.clientX / innerWidth - 0.5;
  stage.style.setProperty('--glint', 50 - dx * 58 + '%');
  stage.style.setProperty('--yaw', dx * 10 + 'deg');
  stage.style.setProperty('--mx', dx * 20 + 'px');
  stage.style.setProperty('--my', (e.clientY / innerHeight - 0.5) * 20 + 'px');
});
function release(e) {
  if (!swipe || swipe.id !== e.pointerId) return;
  const start = swipe;
  swipe = null;
  product.classList.remove('turning');
  if (start.onCan) lean(0);
  if (e.type !== 'pointerup') return;
  if (start.onCan) {
    if (start.dragging) ignoreClick = performance.now() + 300;
    return;
  }
  const dx = e.clientX - start.x,
    dy = e.clientY - start.y;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    const dir = dx < 0 ? 1 : -1;
    ignoreClick = performance.now() + 300;
    choose(index + dir, dir);
  }
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
product.addEventListener('lostpointercapture', release);
const audioButton = $('#sound');
audioButton.onclick = async () => {
  if (enabled) {
    enabled = false;
    const previous = sound;
    sound = null;
    previous?.close();
  } else {
    try {
      sound ||= new AudioContext();
      await sound.resume();
      enabled = sound.state === 'running';
      if (enabled) fizz(false);
    } catch {
      enabled = false;
      $('#status').textContent = 'Audio unavailable in this browser.';
    }
  }
  audioButton.setAttribute('aria-pressed', String(enabled));
  audioButton.title = enabled ? 'Mute sound' : 'Turn sound on';
};
// A short pressure transient and filtered noise, generated locally on user input.
function fizz(pop) {
  if (!enabled || !sound) return;
  const rate = sound.sampleRate,
    duration = pop ? 1.6 : 0.17;
  const buffer = sound.createBuffer(1, Math.ceil(rate * duration), rate),
    data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      noise = random(-1, 1),
      crack = Math.max(0, t - 0.065);
    data[i] = pop
      ? noise * 0.42 * Math.exp(-t * 93) +
        (noise - last) * 0.13 * Math.exp(-crack * 2.6) * (t > 0.065) +
        Math.sin(3100 * t) * 0.18 * Math.exp(-t * 47) +
        Math.sin(980 * crack) * 0.4 * Math.exp(-crack * 32)
      : Math.sin(t * (1570 + 3900 * t)) * 0.14 * Math.exp(-t * 27);
    last = noise;
  }
  const src = sound.createBufferSource();
  src.buffer = buffer;
  src.connect(sound.destination);
  src.start();
}
// Decode the liquid animation separately from the hero. Each play gets a fresh
// object URL so browsers never resume a previous splash in the middle.
// Mount visual layers even when a cached copy of the original document is served.
const burst = $('#burst') || new Image();
if (!burst.isConnected) {
  burst.id = 'burst';
  burst.hidden = true;
  burst.alt = '';
  $('#stage > canvas').before(burst);
}
if (!$('.pack')) {
  const pack = document.createElement('span');
  pack.className = 'pack';
  const can = $('.can');
  can.before(pack);
  const reflection = document.createElement('span');
  reflection.className = 'reflection';
  pack.append(can, reflection);
}
// Orthographic view of a spun aluminium shell. At eye level the cutout can
// render directly. When looking down, project the shoulder and printed
// cylinder separately so the label follows the curvature of the metal.
const sleeve = document.createElement('canvas');
sleeve.className = 'sleeve';
sleeve.setAttribute('aria-hidden', 'true');
const front = $('.pack .can');
front.after(sleeve);
const surface = sleeve.getContext('2d');
let viewAngle = 0,
  lastAngle = -1,
  lastSrc = '';
front.addEventListener('load', () => renderCan(viewAngle));
function renderCan(rise) {
  viewAngle = rise;
  if (!rise || !surface || !front.complete || !front.naturalWidth) {
    product.classList.remove('projected');
    lastAngle = -1;
    return;
  }
  if (lastSrc === front.src && lastAngle === rise && cameraFrame) return;
  lastSrc = front.src;
  lastAngle = rise;
  const w = front.naturalWidth,
    h = front.naturalHeight;
  if (sleeve.width !== w || sleeve.height !== h) {
    sleeve.width = w;
    sleeve.height = h;
  }
  const sine = 0.445 * rise,
    cosine = Math.sqrt(1 - sine * sine);
  const neck = h * 0.016,
    seam = Math.round(h * 0.044),
    shoulder = Math.round(h * 0.094);
  const top = Math.round(h * 0.021 * rise);
  surface.clearRect(0, 0, w, h);
  const step = rise === 1 || !cameraFrame ? 1 : 2;
  for (let x = 0; x < w; x += step) {
    const dx = x + step / 2 - w / 2;
    const depth = (r) => Math.sqrt(Math.max(0, (w * r) ** 2 - dx ** 2));
    const at = (y, r) => Math.round(neck + (y - neck) * cosine + sine * depth(r));
    const a = at(top, 0.431),
      b = at(seam, 0.442),
      c = at(shoulder, 0.499);
    surface.drawImage(front, x, top, step, seam - top, x, a, step, b - a);
    surface.drawImage(front, x, seam, step, shoulder - seam, x, b, step, c - b);
    surface.drawImage(
      front,
      x,
      shoulder,
      step,
      h - shoulder,
      x,
      c,
      step,
      Math.round((h - shoulder) * cosine),
    );
  }
  product.classList.add('projected');
}

let liquid,
  playbackURL,
  attempt = 0,
  pending = false;
function preloadLiquid() {
  if (motion.matches) return Promise.resolve(null);
  if (!liquid)
    liquid = fetch(imageURL('burst'))
      .then((res) => {
        if (!res.ok) throw Error('Liquid asset unavailable');
        return res.blob();
      })
      .catch(() => {
        liquid = null;
        return null;
      });
  return liquid;
}
addEventListener('load', preloadLiquid, { once: true });
function clearBurst() {
  burst.onerror = null;
  burst.hidden = true;
  burst.removeAttribute('src');
  if (playbackURL) URL.revokeObjectURL(playbackURL);
  playbackURL = null;
}
function mist(w, h, x, y, size, tint) {
  const canvas = $('#stage > canvas'),
    ctx = canvas.getContext('2d');
  const scale = Math.min(devicePixelRatio, 1.7);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  const grains = Array.from({ length: 340 }, (_, i) => {
    const foam = i < 180;
    const speed = random(0.29, 0.92) * size;
    const a = random(-1.22, 1.22);
    const r = foam ? random(0.001, 0.004) * size : (0.00068 + Math.random() ** 4 * 0.0035) * size;
    return {
      start: random(0.015, foam ? 1.68 : 0.58),
      life: foam ? random(0.13, 0.43) : random(0.64, 1.45),
      x: x + random(-0.032, 0.032) * size,
      y: y + random(-0.009, 0.009) * size,
      vx: Math.sin(a) * speed * (foam ? 0.058 : 1),
      vy: -Math.cos(a) * speed * (foam ? 0.09 : 1),
      g: (foam ? 0.32 : 1.75) * size,
      foam,
      r,
    };
  });
  const glass = ctx.createRadialGradient(-0.31, -0.35, 0.04, 0, 0, 1);
  glass.addColorStop(0, '#fff');
  glass.addColorStop(0.24, '#ffffffe5');
  glass.addColorStop(0.38, tint + '63');
  glass.addColorStop(0.7, tint + '96');
  glass.addColorStop(0.86, '#8c42048a');
  glass.addColorStop(1, '#fff8');
  return (time) => {
    ctx.clearRect(0, 0, w, h);
    for (const p of grains) {
      const t = time - p.start;
      if (t < 0 || t > p.life) continue;
      const px = p.x + t * p.vx,
        py = p.y + p.vy * t + 0.5 * p.g * t * t;
      if (p.foam && py > y + 0.015 * size) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(p.vy + p.g * t, p.vx));
      ctx.scale(p.r * (p.foam ? 1 : 1.3), p.r);
      ctx.globalAlpha = clamp((p.life - t) * 6) * clamp(t * 32) * clamp((2.05 - time) * 5);
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
}
async function pop() {
  if (!ready) {
    travel(true);
    return;
  }
  if (shot || pending) return;
  reset();
  pending = true;
  const token = attempt;
  const wait = setTimeout(() => {
    if (token === attempt) $('#pull').textContent = 'Opening…';
  }, 180);
  const blob = await preloadLiquid();
  clearTimeout(wait);
  if (token !== attempt) return;
  const reduced = motion.matches || !blob;
  const f = flavors[index];
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const base = $('.opening').getBoundingClientRect();
  const x = base.left + base.width / 2,
    y = base.top + base.height * 0.55;
  const size = Math.min(1.48 * h, 1.85 * w);
  burst.style.cssText =
    'left:' +
    x +
    'px;top:' +
    y +
    'px;width:' +
    size +
    'px;filter:hue-rotate(' +
    f.hue +
    'deg) saturate(1.04);opacity:0';
  const draw = reduced ? null : mist(w, h, x, y, size, f.ink);
  stage.classList.add('open');
  $('#status').textContent = f.name + ' opened!';
  $('#prompt').inert = true;
  fizz(true);
  if (!reduced) {
    $('.ring').animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'perspective(640px) rotateX(38deg) translateY(-9%)', opacity: 1, offset: 0.37 },
        { transform: 'none', opacity: 0 },
      ],
      { duration: 240, easing: 'ease-out' },
    );
    product.animate(
      [{ transform: 'none' }, { transform: 'translateY(.72%)', offset: 0.23 }, { transform: 'none' }],
      { duration: 300, easing: 'ease-out' },
    );
  }
  const start = performance.now() + 65;
  let launched = false;
  function tick(now) {
    const t = (now - start) / 1000;
    if (t >= 0 && !launched) {
      launched = true;
      burst.hidden = false;
      if (!reduced) playbackURL = URL.createObjectURL(blob);
      burst.onerror = () => {
        burst.onerror = null;
        burst.src = imageURL('spray');
      };
      burst.src = playbackURL || imageURL('spray');
    }
    const duration = reduced ? 1.15 : 2.08;
    if (t >= 0) {
      burst.style.opacity = clamp(((reduced ? 1.15 : 1.81) - t) * 5);
      if (draw) draw(t);
    }
    if (t < duration) shot = requestAnimationFrame(tick);
    else {
      clearBurst();
      shot = 0;
      pending = false;
      $('#pull').textContent = 'Pop again';
      $('#prompt').inert = false;
      stage.classList.add('replay');
      product.setAttribute('aria-label', 'Pop again');
    }
  }
  shot = requestAnimationFrame(tick);
}
product.onclick = (e) => {
  if (!e.detail || performance.now() > ignoreClick) pop();
};
$('#pull').onclick = pop;
choose(0, 1, true);
sync();
