/* File: script.js */
(() => {
    'use strict';

    const PORTRAIT_SRC = 'bryle.webp';
    const PORTRAIT_WIDTH = 600;
    const COLS = 10;
    const ROWS = 14;
    const GREETING = 'Hello!';

    const root = document.documentElement;
    const intro = document.getElementById('intro');
    const brand = document.querySelector('.brand-name');
    const indicator = document.querySelector('.scroll-indicator');
    const canvas = document.getElementById('portrait');
    const ctx = canvas.getContext('2d');
    const bubble = document.getElementById('bubble');
    const nav = document.getElementById('storyNav');
    const navLinks = [...nav.querySelectorAll('a')];
    const chapters = [...document.querySelectorAll('.chapter')].map((el) => ({
        el,
        stage: el.querySelector('.stage'),
        inner: el.querySelector('.chapter-inner'),
        items: [...el.querySelectorAll('[data-reveal]')],
    }));

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animated = !motionQuery.matches;
    const clamp = (value) => Math.min(1, Math.max(0, value));
    const ease = (t) => 1 - (1 - t) ** 3;

    const image = new Image();
    let tiles = [];
    let drawnProgress = -1;
    let frameRequested = false;

    function decodeBrand() {
        const target = brand.textContent.trim();
        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789_';
        let solved = 0;
        const timer = setInterval(() => {
            brand.textContent = [...target]
                .map((letter, i) =>
                    i < solved ? letter : chars[Math.floor(Math.random() * chars.length)]
                )
                .join('');
            if (solved >= target.length) {
                clearInterval(timer);
                indicator.classList.add('is-visible');
            }
            solved += 1 / 3;
        }, 40);
    }

    // Bottom rows start first so the portrait builds upward; jitter avoids a rigid wipe.
    function buildTiles() {
        tiles = Array.from({ length: COLS * ROWS }, (_, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            const order = (ROWS - 1 - row) / (ROWS - 1);
            const start = clamp(order * 0.74 + (Math.random() - 0.5) * 0.06);
            return { col, row, start };
        });
    }

    function drawPortrait(progress) {
        if (!tiles.length || progress === drawnProgress) return;
        drawnProgress = progress;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (progress >= 1) {
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            return;
        }

        const width = canvas.width / COLS;
        const height = canvas.height / ROWS;
        const sourceWidth = image.naturalWidth / COLS;
        const sourceHeight = image.naturalHeight / ROWS;

        tiles.forEach(({ col, row, start }) => {
            const t = clamp((progress - start) / 0.2);
            if (t === 0) return;
            ctx.globalAlpha = clamp(t * 1.4);
            ctx.drawImage(
                image,
                col * sourceWidth,
                row * sourceHeight,
                sourceWidth,
                sourceHeight,
                col * width,
                row * height + (1 - ease(t)) * canvas.height * 0.14,
                width + 0.5,
                height + 0.5
            );
        });
        ctx.globalAlpha = 1;
    }

    // Reveals a chapter's items in order and returns the item currently in focus.
    function revealChapter({ el, stage, inner, items }) {
        const travel = el.offsetHeight - stage.offsetHeight;
        // The final 25% of travel is a reading pause before the chapter leaves.
        const position = clamp(-el.getBoundingClientRect().top / (travel * 0.75)) * items.length;
        const style = getComputedStyle(stage);
        const room =
            stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        let shift = 0;
        let current = null;

        items.forEach((item, i) => {
            const t = ease(clamp(position - i));
            item.style.opacity = t;
            item.style.transform = `translateY(calc(var(--reveal-distance) * ${1 - t}))`;
            if (t === 0) return;
            current = item;
            // On short screens, lift the column so the newest item stays in view.
            const needed = Math.max(0, item.offsetTop + item.offsetHeight - room);
            shift += Math.max(0, needed - shift) * t;
        });

        inner.style.transform = `translateY(${-shift}px)`;
        return current;
    }

    function render() {
        frameRequested = false;
        const viewport = window.innerHeight;
        const assembleDistance = Math.max(1, (intro.offsetHeight - viewport) * 0.75);
        const introProgress = animated ? clamp(window.scrollY / assembleDistance) : 1;
        drawPortrait(introProgress);

        let active = -1;
        let focused = null;
        chapters.forEach((chapter, i) => {
            const item = animated ? revealChapter(chapter) : null;
            if (chapter.el.getBoundingClientRect().top <= viewport * 0.4) {
                active = i;
                focused = item;
            }
        });

        let message = introProgress >= 1 ? GREETING : '';
        if (active >= 0) message = focused?.dataset.bubble ?? chapters[active].el.dataset.bubble;

        // Writing only on change stops screen readers repeating the message.
        if (message && bubble.textContent !== message) bubble.textContent = message;
        bubble.classList.toggle('is-visible', Boolean(message));
        nav.classList.toggle('is-visible', active >= 0);
        navLinks.forEach((link, i) => {
            if (i === active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
    }

    function requestRender() {
        if (frameRequested) return;
        frameRequested = true;
        requestAnimationFrame(render);
    }

    if (animated) {
        root.classList.add('motion');
        chapters.forEach(({ el, items }) => el.style.setProperty('--steps', items.length));
        decodeBrand();

        // Keyboard users must never focus an invisible link.
        document.querySelector('main').addEventListener('focusin', ({ target }) => {
            const chapter = target.closest('[data-reveal]')?.closest('.chapter');
            if (!chapter) return;
            const end = chapter.offsetTop + chapter.offsetHeight - window.innerHeight;
            window.scrollTo({ top: end });
        });
    }

    image.addEventListener('load', () => {
        canvas.width = PORTRAIT_WIDTH;
        canvas.height = Math.round(PORTRAIT_WIDTH * (image.naturalHeight / image.naturalWidth));
        buildTiles();
        requestRender();
    });
    image.addEventListener('error', () => {
        canvas.hidden = true;
    });
    image.src = PORTRAIT_SRC;

    motionQuery.addEventListener('change', () => window.location.reload());
    window.addEventListener('scroll', requestRender, { passive: true });
    window.addEventListener('resize', requestRender, { passive: true });
    document.fonts?.ready.then(requestRender);
    requestRender();
})();
