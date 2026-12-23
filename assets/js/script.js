/* File: assets/js/script.js */
(() => {
    'use strict';

    const PORTRAIT_SRC = 'assets/img/bryle.webp';
    const PORTRAIT_WIDTH = 600;
    const COLS = 10;
    const ROWS = 14;
    const GREETING = 'こんにちは、お元気ですか？';
    const BUBBLE_DURATION_MS = 3000;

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
        isDeck: Boolean(el.querySelector('.job-deck')),
        position: 0,
        dots: [],
    }));

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animated = !motionQuery.matches;
    const clamp = (value) => Math.min(1, Math.max(0, value));
    const ease = (t) => 1 - (1 - t) ** 3;
    // Each step waits, moves, then rests, so one small scroll never skips ahead.
    const STEP_DELAY = 0.3;
    const STEP_MOVE = 0.55;
    const DECK_DELAY = 0.2;
    const DECK_MOVE = 0.75;
    const DECK_DAMPING = 0.18;
    const easeInOut = (t) => t * t * (3 - 2 * t);

    // Initials stay as the fallback until a logo file is actually available.
    document.querySelectorAll('.logo img').forEach((img) => {
        const show = () => img.parentElement.classList.add('has-image');
        if (img.complete && img.naturalWidth) show();
        else img.addEventListener('load', show);
    });

    const image = new Image();
    let tiles = [];
    let drawnProgress = -1;
    let frameRequested = false;
    let renderFrame = 0;
    let lastMessage = '';
    let bubbleTimer = 0;

    // Shows each new message briefly so it never sits over the reading area.
    function announce(message) {
        if (message === lastMessage) return;
        lastMessage = message;
        clearTimeout(bubbleTimer);
        bubble.classList.toggle('is-visible', Boolean(message));
        if (!message) return;
        bubble.textContent = message;
        bubbleTimer = setTimeout(() => bubble.classList.remove('is-visible'), BUBBLE_DURATION_MS);
    }

    // Scrambles an element's text, then settles it letter by letter from the left.
    function decode(element, onDone) {
        const target = element.textContent.trim();
        const length = [...target].length;
        const letters = 'abcdefghijklmnopqrstuvwxyz';
        const digits = '0123456789';
        const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];
        // Digits scramble as digits and punctuation stays, so the width barely moves.
        const scramble = (char) => {
            if (/\d/.test(char)) return pick(digits);
            return /[a-z]/i.test(char) ? pick(letters) : char;
        };
        // Short words take as long as the brand name, so all finish together.
        const perTick = length / 30;
        let solved = 0;
        const timer = setInterval(() => {
            element.textContent = [...target]
                .map((char, i) => (i < solved ? char : scramble(char)))
                .join('');
            if (solved >= length) {
                clearInterval(timer);
                onDone?.();
            }
            solved += perTick;
        }, 40);
    }

    // Waits for every deferred script, so the project count is final before scrambling.
    function decodeIntro() {
        decode(brand, () => indicator.classList.add('is-visible'));
        document.querySelectorAll('.stat-part, .stat .label').forEach((element) => decode(element));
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

    // Fades the whole chapter in and out, and reveals its items in order.
    function revealChapter(chapter) {
        const { el, stage, inner, items, isDeck, dots } = chapter;
        const viewport = window.innerHeight;
        const { top, bottom } = el.getBoundingClientRect();
        const enter = ease(clamp((viewport - top) / (viewport * 0.7)));
        const leave = clamp((bottom - viewport * 0.3) / (viewport * 0.6));
        stage.style.opacity = Math.min(enter, leave);
        const travel = el.offsetHeight - stage.offsetHeight;
        // The final 15% of travel is a reading pause before the chapter leaves.
        const target = clamp(-top / (travel * 0.85)) * items.length;
        let position = target;
        if (isDeck) {
            // Glide toward the scroll position so wheel notches do not cause jumps.
            chapter.position += (target - chapter.position) * DECK_DAMPING;
            if (Math.abs(target - chapter.position) < 0.001) chapter.position = target;
            else requestRender();
            position = chapter.position;
        }
        const style = getComputedStyle(stage);
        const room =
            stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        let shift = 0;

        const progress = items.map((_, i) =>
            isDeck
                ? easeInOut(clamp((position - i - DECK_DELAY) / DECK_MOVE))
                : ease(clamp((position - i - STEP_DELAY) / STEP_MOVE))
        );

        items.forEach((item, i) => {
            const t = progress[i];
            if (isDeck) {
                // A role leaves upward as the next one rises from below.
                const exit = progress[i + 1] ?? 0;
                // Fade out before fading in, so two roles never overlap.
                item.style.opacity = clamp(2 * t - 1) * clamp(1 - 2 * exit);
                item.style.transform = `translateY(calc(var(--reveal-distance) * ${1 - t - exit}))`;
                if (t === 0) return;
            } else {
                item.style.opacity = t;
                item.style.transform = `translateY(calc(var(--reveal-distance) * ${1 - t}))`;
                if (t === 0) return;
            }
            // On short screens, lift the column so the newest item stays in view.
            const needed = Math.max(0, item.offsetTop + item.offsetHeight - room);
            shift += Math.max(0, needed - shift) * t;
        });

        const activeDot = Math.max(0, progress.filter((t) => t >= 0.5).length - 1);
        dots.forEach((dot, i) => {
            if (i === activeDot) dot.setAttribute('aria-current', 'step');
            else dot.removeAttribute('aria-current');
        });

        inner.style.transform = `translateY(${-Math.round(shift)}px)`;
    }

    function render() {
        cancelAnimationFrame(renderFrame);
        frameRequested = false;
        const viewport = window.innerHeight;
        const assembleDistance = Math.max(1, (intro.offsetHeight - viewport) * 0.75);
        const introProgress = animated ? clamp(window.scrollY / assembleDistance) : 1;
        drawPortrait(introProgress);

        let active = -1;
        chapters.forEach((chapter, i) => {
            if (animated) revealChapter(chapter);
            if (chapter.el.getBoundingClientRect().top <= viewport * 0.4) {
                active = i;
            }
        });

        const greeting = introProgress >= 1 ? GREETING : '';
        announce(active >= 0 ? chapters[active].el.dataset.bubble : greeting);
        nav.classList.toggle('is-visible', active >= 0);
        navLinks.forEach((link, i) => {
            if (i === active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
        window.dispatchEvent(new Event('chaptersrendered'));
    }

    function requestRender() {
        if (frameRequested) return;
        frameRequested = true;
        renderFrame = requestAnimationFrame(render);
    }

    // Dots exist only in animated mode; otherwise every role is already visible.
    function buildDots(chapter) {
        const group = document.createElement('div');
        group.className = 'dots';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Choose a role');
        chapter.dots = chapter.items.map((_, i) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'dot';
            dot.setAttribute('aria-label', `Role ${i + 1} of ${chapter.items.length}`);
            dot.addEventListener('click', () => {
                const { el, stage, items } = chapter;
                const travel = el.offsetHeight - stage.offsetHeight;
                const top = el.getBoundingClientRect().top + window.scrollY;
                window.scrollTo({ top: top + ((i + 0.98) / items.length) * travel * 0.85 });
            });
            group.append(dot);
            return dot;
        });
        chapter.inner.querySelector('.job-deck').before(group);
    }

    if (animated) {
        root.classList.add('motion');
        chapters.filter((chapter) => chapter.isDeck).forEach(buildDots);
        chapters.forEach(({ el, items }) => el.style.setProperty('--steps', items.length));
        document.addEventListener('DOMContentLoaded', decodeIntro, { once: true });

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
        canvas.style.setProperty('--portrait-ratio', canvas.height / canvas.width);
        requestRender();
    });
    image.addEventListener('error', () => {
        canvas.hidden = true;
    });
    image.src = PORTRAIT_SRC;

    motionQuery.addEventListener('change', () => window.location.reload());
    window.addEventListener('scroll', requestRender, { passive: true });
    window.addEventListener('glideframe', render);
    window.addEventListener('resize', requestRender, { passive: true });
    document.fonts?.ready.then(requestRender);
    requestRender();
})();
