/* File: assets/js/greeting.js */
(() => {
    'use strict';

    const GREETINGS = [
        { lang: 'ja', text: 'こんにちは世界,' },
        { lang: 'en', text: 'Hello World,' },
        { lang: 'zh-Hans', text: '你好世界,' },
        { lang: 'fil', text: 'Kumusta Mundo,' },
        { lang: 'ko', text: '안녕, 세상,' },
        { lang: 'es', text: 'Hola Mundo,' },
        { lang: 'fr', text: 'Bonjour le Monde,' },
    ];
    const TYPE_MS = 110;
    const DELETE_MS = 60;
    const HOLD_MS = 1800;

    const section = document.getElementById('hello');
    const word = document.getElementById('greetingWord');
    if (!section || !word) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let index = 0;
    let length = [...GREETINGS[0].text].length;
    let deleting = true;
    let timer = 0;
    let onScreen = false;

    function step() {
        const letters = [...GREETINGS[index].text];
        length += deleting ? -1 : 1;
        word.textContent = letters.slice(0, length).join('');

        let delay = deleting ? DELETE_MS : TYPE_MS;
        if (deleting && length === 0) {
            deleting = false;
            index = (index + 1) % GREETINGS.length;
            word.lang = GREETINGS[index].lang;
        } else if (!deleting && length === letters.length) {
            deleting = true;
            delay = HOLD_MS;
        }
        timer = setTimeout(step, delay);
    }

    // Runs only while visible, so nothing ticks off screen.
    function sync() {
        clearTimeout(timer);
        if (onScreen) timer = setTimeout(step, HOLD_MS);
    }

    new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
    }).observe(section);
})();
