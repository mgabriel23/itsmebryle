/* File: assets/js/theme.js
   Loaded in <head> without defer, so the saved theme applies before first paint. */
(() => {
    'use strict';

    const STORAGE_KEY = 'theme';
    const THEMES = new Set(['light', 'dark']);
    const THEME_COLORS = { light: '#fafafa', dark: '#0b0d17' };
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const root = document.documentElement;

    function readStoredTheme() {
        try {
            const value = localStorage.getItem(STORAGE_KEY);
            return THEMES.has(value) ? value : null;
        } catch {
            return null;
        }
    }

    function storeTheme(value) {
        try {
            localStorage.setItem(STORAGE_KEY, value);
        } catch {
            // Persistence is an enhancement; the toggle still works without it.
        }
    }

    function applyTheme(value) {
        root.dataset.theme = value;
        document
            .querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', THEME_COLORS[value]);
    }

    const currentTheme = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');
    const nextTheme = () => (currentTheme() === 'dark' ? 'light' : 'dark');

    function setRevealOrigin(toggle) {
        const rect = toggle.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const radius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );
        root.style.setProperty('--theme-reveal-x', `${x}px`);
        root.style.setProperty('--theme-reveal-y', `${y}px`);
        root.style.setProperty('--theme-reveal-radius', `${radius}px`);
    }

    function initToggles() {
        const toggles = [...document.querySelectorAll('[data-theme-toggle]')];
        const updateLabels = () =>
            toggles.forEach((t) => t.setAttribute('aria-label', `Switch to ${nextTheme()} theme`));
        const allowsMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

        updateLabels();
        toggles.forEach((toggle) => {
            toggle.addEventListener('click', () => {
                const next = nextTheme();
                const applyAndPersist = () => {
                    applyTheme(next);
                    storeTheme(next);
                    updateLabels();
                };
                if (allowsMotion && document.startViewTransition) {
                    setRevealOrigin(toggle);
                    document.startViewTransition(applyAndPersist);
                } else {
                    applyAndPersist();
                }
            });
        });

        systemDark.addEventListener('change', ({ matches }) => {
            if (readStoredTheme() !== null) return;
            applyTheme(matches ? 'dark' : 'light');
            updateLabels();
        });
    }

    applyTheme(readStoredTheme() ?? (systemDark.matches ? 'dark' : 'light'));
    document.addEventListener('DOMContentLoaded', initToggles);
})();
