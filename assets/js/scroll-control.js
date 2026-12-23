/* File: assets/js/scroll-control.js
   One wheel or swipe gesture advances exactly one step, whatever its force.
   Keyboard, scrollbar, nav links and pinch zoom keep their native behaviour. */
(() => {
    'use strict';

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const STEP_MS = 500;
    const WHEEL_QUIET_MS = 120; // trackpad momentum must settle before the next step
    const MIN_SWIPE_PX = 25;
    const MIN_WHEEL_DELTA = 4;
    const REVEAL_SHARE = 0.85; // must match the reveal travel in script.js
    const INTERRUPT_AFTER = 0.5; // share of a glide after which the next gesture is accepted

    let frame = 0;
    let glideStart = 0;
    let glideTarget = 0;
    let lastWheel = 0;
    let touchStartY = null;
    let touchStartX = 0;

    // Stops are measured on demand, so rotation and font loading need no listeners.
    function getStops() {
        const viewport = window.innerHeight;
        const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
        const intro = document.getElementById('intro');
        const stops = [
            0,
            (intro.offsetHeight - viewport) * 0.75,
            topOf(document.getElementById('hello')),
        ];

        document.querySelectorAll('.chapter').forEach((chapter) => {
            const top = topOf(chapter);
            const travel = chapter.offsetHeight - chapter.querySelector('.stage').offsetHeight;
            const count = chapter.querySelectorAll('[data-reveal]').length;
            stops.push(top);
            for (let i = 0; i < count; i += 1) {
                stops.push(top + ((i + 0.98) / count) * travel * REVEAL_SHARE);
            }
        });

        const max = document.documentElement.scrollHeight - viewport;
        return stops.map((y) => Math.round(Math.min(y, max))).sort((a, b) => a - b);
    }

    function cancel() {
        cancelAnimationFrame(frame);
        frame = 0;
    }

    function glideTo(target) {
        const from = window.scrollY;
        glideStart = performance.now();
        glideTarget = target;
        const tick = (now) => {
            const t = Math.min(1, Math.max(0, (now - glideStart) / STEP_MS));
            const eased = 1 - (1 - t) ** 3;
            window.scrollTo({
                top: Math.round(from + (target - from) * eased),
                behavior: 'instant',
            });
            window.dispatchEvent(new Event('glideframe'));
            frame = t < 1 ? requestAnimationFrame(tick) : 0;
        };
        frame = requestAnimationFrame(tick);
    }

    function step(direction) {
        if (frame && performance.now() - glideStart < STEP_MS * INTERRUPT_AFTER) return;
        // Mid-glide, count from the destination so no step is repeated or skipped.
        const y = frame ? glideTarget : window.scrollY;
        const stops = getStops();
        const target =
            direction > 0
                ? stops.find((stop) => stop > y + 2)
                : stops.reverse().find((stop) => stop < y - 2);
        if (target === undefined) return;
        cancel();
        glideTo(target);
    }

    const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

    window.addEventListener(
        'wheel',
        (event) => {
            if (event.ctrlKey || isZoomed() || document.querySelector('dialog[open]')) return;
            event.preventDefault();
            if (Math.abs(event.deltaY) < MIN_WHEEL_DELTA) return;
            const isNewGesture = event.timeStamp - lastWheel > WHEEL_QUIET_MS;
            lastWheel = event.timeStamp;
            if (isNewGesture) step(Math.sign(event.deltaY));
        },
        { passive: false }
    );

    window.addEventListener(
        'touchstart',
        (event) => {
            touchStartY =
                event.touches.length === 1 && !isZoomed() && !document.querySelector('dialog[open]')
                    ? event.touches[0].clientY
                    : null;
            touchStartX = event.touches[0]?.clientX ?? 0;
        },
        { passive: true }
    );

    window.addEventListener(
        'touchmove',
        (event) => {
            if (touchStartY !== null && event.touches.length === 1 && event.cancelable)
                event.preventDefault();
        },
        { passive: false }
    );

    window.addEventListener(
        'touchend',
        (event) => {
            if (touchStartY === null) return;
            const distance = touchStartY - event.changedTouches[0].clientY;
            touchStartY = null;
            if (Math.abs(event.changedTouches[0].clientX - touchStartX) > Math.abs(distance))
                return;
            if (Math.abs(distance) >= MIN_SWIPE_PX) step(Math.sign(distance));
        },
        { passive: true }
    );

    // Any deliberate click or key press takes over from a running glide.
    window.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse') cancel();
    });
    window.addEventListener('keydown', cancel);
})();
