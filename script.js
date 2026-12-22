const chars = 'abcdefghijklmnopqrstuvwxyz0123456789_';
const brandName = document.querySelector('.brand-name');
const scrollIndicator = document.querySelector('.scroll-indicator');
const introPhase = document.getElementById('introPhase');
const introEl = document.getElementById('intro');
const canvas = document.getElementById('tetrisPortrait');
const ctx = canvas.getContext('2d');
const animeBubble = document.getElementById('animeBubble');
const storyNav = document.getElementById('storyNav');
const navItems = Array.from(document.querySelectorAll('.story-nav-item'));
const panels = Array.from(document.querySelectorAll('.panel'));

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/* ── 1. Brand name decode ─────────────────────────────────── */
function decodeText() {
    const target = brandName.dataset.text;

    if (reduceMotion) {
        brandName.textContent = target;
        scrollIndicator.classList.add('visible');
        return;
    }

    let iteration = 0;

    const interval = setInterval(() => {
        brandName.textContent = target
            .split('')
            .map((letter, index) => {
                if (index < iteration) return target[index];
                return chars[Math.floor(Math.random() * chars.length)];
            })
            .join('');

        if (iteration >= target.length) {
            clearInterval(interval);
            requestAnimationFrame(() => scrollIndicator.classList.add('visible'));
        }

        iteration += 1 / 3;
    }, 40);
}

window.addEventListener('DOMContentLoaded', () => setTimeout(decodeText, 200));

/* ── 2. Portrait tile reveal ──────────────────────────────── */
const img = new Image();
img.src = 'bryle.webp';

const COLS = 10;
const ROWS = 14;

canvas.width = 600;
canvas.height = 720;

let tiles = [];
let currentProgress = 0;
let targetProgress = 0;
let reachedIntroBottom = false;
let imgReady = false;

function buildTiles() {
    tiles = [];

    for (let r = ROWS - 1; r >= 0; r--) {
        for (let c = 0; c < COLS; c++) {
            const rowFactor = (ROWS - 1 - r) / (ROWS - 1);
            const jitter = (Math.random() - 0.5) * 0.06;
            const start = Math.max(0, Math.min(0.76, rowFactor * 0.74 + jitter));
            const duration = 0.18;

            tiles.push({
                c,
                r,
                start,
                end: Math.min(0.94, start + duration),
            });
        }
    }
}

function drawTiles(progress) {
    const tileW = canvas.width / COLS;
    const tileH = canvas.height / ROWS;
    const srcTileW = img.naturalWidth / COLS;
    const srcTileH = img.naturalHeight / ROWS;

    for (const tile of tiles) {
        if (progress <= tile.start) continue;

        const isDone = progress >= tile.end;
        const rawT = isDone ? 1 : (progress - tile.start) / (tile.end - tile.start);
        const easedT = isDone ? 1 : easeOutCubic(rawT);
        const yOffset = isDone ? 0 : (1 - easedT) * canvas.height * 0.14;

        ctx.save();
        ctx.globalAlpha = isDone ? 1 : Math.min(1, rawT * 1.4);

        ctx.drawImage(
            img,
            tile.c * srcTileW,
            tile.r * srcTileH,
            srcTileW,
            srcTileH,
            tile.c * tileW,
            tile.r * tileH + yOffset,
            Math.ceil(tileW) + 0.5,
            Math.ceil(tileH) + 0.5
        );

        ctx.restore();
    }
}

img.onload = () => {
    canvas.width = 600;
    canvas.height = Math.round(600 * (img.naturalHeight / img.naturalWidth));
    buildTiles();
    imgReady = true;
};

/* ── 3. Layout measurement ────────────────────────────────── */
let vh = window.innerHeight;
let introTop = 0;
let introHeight = 0;
let storyStart = 0;

function measure() {
    vh = window.innerHeight;
    introTop = introPhase.offsetTop;
    introHeight = introPhase.offsetHeight;
    // Panel 0 is centred exactly one screen after the intro's bottom edge
    storyStart = introTop + introHeight - vh;
}

/* ── 4. Portrait + hero fade ──────────────────────────────── */
function updatePortrait(scrolled, p) {
    const rectTop = introTop - scrolled;
    const rectBottom = introTop + introHeight - scrolled;
    const scrollable = Math.max(1, introHeight - vh);
    const rawProgress = clamp(-rectTop / scrollable, 0, 1);
    const atBottom = rectBottom <= vh + 4;

    reachedIntroBottom = atBottom && rawProgress >= 0.985;
    targetProgress = reachedIntroBottom ? 1 : Math.min(rawProgress, 0.96);

    // Hero lifts away once the sticky phase ends
    const exitStart = introHeight - vh;
    const exit = clamp((scrolled - exitStart) / (vh * 0.4), 0, 1);
    introEl.style.opacity = (1 - exit).toFixed(3);

    if (scrolled > 30) scrollIndicator.classList.add('scrolled');
    else scrollIndicator.classList.remove('scrolled');

    // Lerp — never snap to complete until the bottom is truly reached
    const canComplete = reachedIntroBottom && targetProgress >= 0.998;

    if (canComplete) {
        currentProgress = 1;
    } else if (targetProgress <= 0.001) {
        currentProgress = 0;
    } else {
        const cappedTarget = reachedIntroBottom ? targetProgress : Math.min(targetProgress, 0.94);
        currentProgress += (cappedTarget - currentProgress) * 0.16;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (imgReady && currentProgress > 0.002) {
        const isComplete = reachedIntroBottom && currentProgress >= 0.999;

        if (isComplete) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        } else if (currentProgress >= 0.94 && reachedIntroBottom) {
            drawTiles(1);
            const blend = Math.min(1, (currentProgress - 0.94) / 0.059);
            ctx.save();
            ctx.globalAlpha = blend;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            ctx.restore();
        } else {
            drawTiles(currentProgress);
        }

        // Bubble belongs to the intro only — it retires when the story begins
        const showBubble = isComplete && p < -0.15;
        animeBubble.classList.toggle('show', showBubble);
    } else {
        animeBubble.classList.remove('show');
    }
}

/* ── 5. Scroll-driven page transitions ────────────────────── */
function updatePanels(p) {
    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];
        const d = p - i;
        const t = Math.min(1.1, Math.abs(d));
        const opacity = Math.pow(Math.max(0, 1 - Math.min(1, t)), 1.7);
        const y = reduceMotion ? 0 : -d * vh * 0.62;
        const scale = reduceMotion ? 1 : 1 - t * 0.03;

        panel.style.opacity = opacity.toFixed(3);
        panel.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        panel.style.visibility = opacity < 0.005 ? 'hidden' : 'visible';
        panel.classList.toggle('is-active', Math.abs(d) < 0.5);
    }

    const activeIndex = Math.round(clamp(p, 0, panels.length - 1));

    for (let i = 0; i < navItems.length; i++) {
        const isActive = i === activeIndex;
        navItems[i].classList.toggle('is-active', isActive);
        navItems[i].setAttribute('aria-current', isActive ? 'true' : 'false');
    }

    storyNav.classList.toggle('is-visible', p > -0.85);
}

/* ── 6. Single render loop ────────────────────────────────── */
function tick() {
    const scrolled = window.scrollY;
    const p = clamp((scrolled - storyStart) / vh - 1, -1, panels.length - 1);

    updatePortrait(scrolled, p);
    updatePanels(p);

    requestAnimationFrame(tick);
}

/* ── 7. Nav jumps ─────────────────────────────────────────── */
navItems.forEach((item, i) => {
    item.addEventListener('click', () => {
        const target = storyStart + (i + 1) * vh;
        window.scrollTo({ top: target, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
});

/* ── 8. Boot ──────────────────────────────────────────────── */
measure();
tick();

window.addEventListener('resize', measure, { passive: true });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
