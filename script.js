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

/* ── 2. Image preparation ─────────────────────────────────── */
const COLS = 10;
const ROWS = 14;

canvas.width = 600;
canvas.height = 750;

const introImg = new Image();
const introSrc = 'bryle.webp';

const introOffscreen = { canvas: null };
const panelOffscreens = []; // per panel index
const panelImages = []; // per panel Image object

let imgReady = false;
let tiles = [];

function drawImageCover(c, img, x, y, w, h) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let sw, sh, sx, sy;

    if (imgRatio > boxRatio) {
        sh = img.naturalHeight;
        sw = sh * boxRatio;
        sx = (img.naturalWidth - sw) / 2;
        sy = 0;
    } else {
        sw = img.naturalWidth;
        sh = sw / boxRatio;
        sx = 0;
        sy = (img.naturalHeight - sh) / 2;
    }

    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function prepareImage(img, w, h) {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    drawImageCover(octx, img, 0, 0, w, h);
    return off;
}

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

function initPanelImages() {
    panels.forEach((panel, i) => {
        const src = panel.dataset.image;
        if (!src) return;
        if (panelImages[i] && panelImages[i].src === src) return;

        const pImg = new Image();
        pImg.onload = () => {
            panelOffscreens[i] = prepareImage(pImg, canvas.width, canvas.height);
        };
        pImg.src = src;
        panelImages[i] = pImg;
    });
}

introImg.onload = () => {
    canvas.width = 600;
    canvas.height = Math.round(600 * (introImg.naturalHeight / introImg.naturalWidth));
    introOffscreen.canvas = prepareImage(introImg, canvas.width, canvas.height);
    imgReady = true;
    buildTiles();
    initPanelImages();
};

introImg.onerror = () => {
    canvas.width = 600;
    canvas.height = 750;
    imgReady = false;
    buildTiles();
    initPanelImages();
};

introImg.src = introSrc;

/* ── 3. Drawing ───────────────────────────────────────────── */
function drawTiles(source, progress, overallAlpha) {
    const tileW = canvas.width / COLS;
    const tileH = canvas.height / ROWS;
    const srcTileW = source.width / COLS;
    const srcTileH = source.height / ROWS;

    for (const tile of tiles) {
        if (progress <= tile.start) continue;

        const isDone = progress >= tile.end;
        const rawT = isDone ? 1 : (progress - tile.start) / (tile.end - tile.start);
        const easedT = isDone ? 1 : easeOutCubic(rawT);
        const yOffset = isDone ? 0 : (1 - easedT) * canvas.height * 0.14;
        const tileAlpha = isDone ? 1 : Math.min(1, rawT * 1.4);

        ctx.save();
        ctx.globalAlpha = overallAlpha * tileAlpha;

        ctx.drawImage(
            source,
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

function drawIntro(progress, alpha) {
    if (!imgReady || !introOffscreen.canvas || progress <= 0.002 || alpha <= 0.002) return;

    if (progress >= 0.999) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(introOffscreen.canvas, 0, 0);
        ctx.restore();
    } else {
        drawTiles(introOffscreen.canvas, progress, alpha);
    }
}

function drawPanel(i, p) {
    const off = panelOffscreens[i];
    if (!off) return;

    const d = p - i;
    let r;
    if (d <= 0) {
        r = 1 - Math.abs(d) * 2;
    } else {
        r = 1 - d * 1.2;
    }
    if (r <= 0.002) return;

    if (d > 0) {
        ctx.save();
        ctx.globalAlpha = r;
        ctx.drawImage(off, 0, 0);
        ctx.restore();
    } else {
        drawTiles(off, r, 1);
    }
}

function drawScene(p, introProgress, introAlpha, forward) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawIntro(introProgress, introAlpha);

    const order = forward ? [0, 1, 2, 3] : [3, 2, 1, 0];
    for (let k = 0; k < panels.length; k++) {
        const i = order[k];
        if (i < panels.length) drawPanel(i, p);
    }
}

/* ── 4. Layout measurement ────────────────────────────────── */
let vh = window.innerHeight;
let introHeight = 0;
let introStickyEnd = 0;
let storyStart = 0;

function measure() {
    vh = window.innerHeight;
    introHeight = introPhase.offsetHeight;
    // sticky phase ends when containerHeight - stickyHeight
    introStickyEnd = Math.max(1, introHeight - introEl.offsetHeight);
    storyStart = introStickyEnd;
}

/* ── 5. Bubble ────────────────────────────────────────────── */
let currentBubbleKey = null;

function bubbleText(key) {
    const panel = panels[key];
    return panel ? panel.dataset.bubble || '' : '';
}

function updateBubble(p) {
    let key = null;

    if (p > -0.35) {
        const nearPanel = Math.round(clamp(p, 0, panels.length - 1));
        if (Math.abs(p - nearPanel) < 0.35) key = nearPanel;
    }

    if (key === currentBubbleKey) return;
    currentBubbleKey = key;

    if (key === null) {
        animeBubble.classList.remove('show');
    } else {
        animeBubble.textContent = bubbleText(key);
        animeBubble.classList.add('show');
    }
}

/* ── 6. Panels ────────────────────────────────────────────── */
function updatePanels(p) {
    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];
        const d = p - i;

        // Whole panel travels: below center -> center -> above center
        const panelY = reduceMotion ? 0 : -d * vh * 0.85;

        // Outgoing panel fades quickly so it clears before the next arrives
        const panelOpacity = reduceMotion
            ? d > 0.55
                ? 0
                : 1
            : d > 0
              ? clamp(1 - d * 2.2, 0, 1)
              : 1;

        panel.style.transform = `translate3d(0, ${panelY.toFixed(1)}px, 0)`;
        panel.style.opacity = panelOpacity.toFixed(3);
        panel.style.visibility = d < -1.05 || d > 0.55 ? 'hidden' : 'visible';

        // Children stagger in only as the panel approaches center
        const inner = panel.querySelector('.panel-inner');
        if (inner) {
            const children = inner.children;
            for (let j = 0; j < children.length; j++) {
                const child = children[j];

                if (reduceMotion) {
                    child.style.transform = '';
                    child.style.opacity = '1';
                    continue;
                }

                const start = -0.9 + j * 0.06;
                const t = clamp((d - start) / 0.35, 0, 1);
                const eased = 1 - Math.pow(1 - t, 3);
                const y = (1 - eased) * 56;

                child.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
                child.style.opacity = eased.toFixed(3);
            }
        }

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

/* ── 7. Render loop ───────────────────────────────────────── */
let introSmoothed = 0;
let pSmoothed = -1;
let lastPSmoothed = -1;
let lastFrameKey = '';

function tick() {
    const scrolled = window.scrollY;
    const p = clamp((scrolled - storyStart) / vh - 1, -1, panels.length - 1);
    const introRaw = clamp(scrolled / Math.max(1, introStickyEnd), 0, 1);

    // Smoothing
    if (introRaw >= 0.999) introSmoothed = 1;
    else if (introRaw <= 0.001) introSmoothed = 0;
    else introSmoothed += (introRaw - introSmoothed) * 0.16;

    pSmoothed += (p - pSmoothed) * 0.2;

    let introAlpha;
    if (pSmoothed <= 0.5) introAlpha = 1;
    else if (pSmoothed >= 1) introAlpha = 0;
    else introAlpha = 1 - (pSmoothed - 0.5) * 2;

    const forward = pSmoothed >= lastPSmoothed;
    lastPSmoothed = pSmoothed;

    const frameKey =
        Math.round(introSmoothed * 500) +
        '|' +
        Math.round(pSmoothed * 500) +
        '|' +
        Math.round(introAlpha * 500) +
        '|' +
        (forward ? '1' : '0');

    if (frameKey !== lastFrameKey) {
        drawScene(pSmoothed, introSmoothed, introAlpha, forward);
        updatePanels(pSmoothed);
        updateBubble(pSmoothed);

        introEl.style.opacity = (1 - Math.pow(clamp((pSmoothed + 1) * 2, 0, 1), 1.4)).toFixed(3);

        if (scrolled > 30) scrollIndicator.classList.add('scrolled');
        else scrollIndicator.classList.remove('scrolled');

        lastFrameKey = frameKey;
    }

    requestAnimationFrame(tick);
}

/* ── 8. Nav jumps ─────────────────────────────────────────── */
navItems.forEach((item, i) => {
    item.addEventListener('click', () => {
        const target = storyStart + (i + 1) * vh;
        window.scrollTo({ top: target, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
});

/* ── 9. Boot ──────────────────────────────────────────────── */
measure();
tick();

window.addEventListener('resize', measure, { passive: true });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
