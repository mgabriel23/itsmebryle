/* File: assets/js/portrait-elements.js
   Swaps the elemental portraits in step with the project wheel. The effect is
   driven by the wheel position itself, so reversing a swipe plays it backwards. */
(() => {
    'use strict';

    const box = document.getElementById('portraitElements');
    if (!box) return;

    const images = [...box.querySelectorAll('img')];
    const stage = box.parentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wrap = (value) => ((value % images.length) + images.length) % images.length;

    function show(offset) {
        const base = Math.floor(offset);
        const progress = offset - base;
        const current = wrap(base);
        const next = wrap(base + 1);
        const still = reduceMotion.matches;
        const burst = still ? 0 : Math.sin(progress * Math.PI); // peaks mid-swipe

        images.forEach((image, i) => {
            const incoming = i === next && progress > 0;
            const visible = still ? i === wrap(Math.round(offset)) : i === current || incoming;
            image.style.opacity = visible ? 1 : 0;
            image.style.zIndex = incoming ? 2 : 1;
            // The new element spreads outward from the orb held in the hand.
            image.style.clipPath =
                incoming && !still ? `circle(${progress * 120}% at 25% 65%)` : 'none';
            image.style.scale = incoming ? 1 + (1 - progress) * 0.12 : 1 + burst * 0.06;
            image.style.filter = `brightness(${1 + burst * 0.35}) saturate(${1 + burst * 0.5})`;
        });

        stage.dataset.element = images[wrap(Math.round(offset))].dataset.element;
        stage.style.setProperty('--element-burst', burst.toFixed(3));
    }

    window.addEventListener('wheelrotate', ({ detail }) => show(detail));
    show(0);
})();
