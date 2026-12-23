/* File: assets/js/back-to-top.js */
(() => {
    'use strict';

    const button = document.getElementById('toTop');
    if (!button) return;

    const update = () =>
        button.classList.toggle('is-visible', window.scrollY > window.innerHeight * 2);

    button.addEventListener('click', () => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
    });
    window.addEventListener('scroll', update, { passive: true });
    update();
})();
