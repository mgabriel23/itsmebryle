/* File: assets/js/project-modal.js */
(() => {
    'use strict';

    const FLY_MS = 450;
    const EXPAND_MS = 520;
    const CLOSE_MS = 280;
    const FLY_SCALE = 1.8;
    const EASE = 'cubic-bezier(0.22, 0.61, 0.28, 1)';

    const dialog = document.getElementById('projectModal');
    if (!dialog?.showModal) return;

    const card = dialog.querySelector('.modal-card');
    const logoSlot = dialog.querySelector('.modal-logo');
    const title = dialog.querySelector('#modalTitle');
    const year = dialog.querySelector('.modal-year');
    const summary = dialog.querySelector('.modal-summary');
    const visit = dialog.querySelector('.modal-visit');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let busy = false;
    let source = null; // the wheel logo the card came from

    const finished = (animation) => animation.finished.catch(() => {});
    const circle = () => `circle(${logoSlot.offsetWidth / 2}px at 50% 50%)`;

    function fill(project, badge) {
        title.textContent = project.name;
        year.textContent = `Built in ${project.year}`;
        summary.textContent = project.summary;
        visit.href = project.url;
        logoSlot.replaceChildren(...badge.cloneNode(true).childNodes);
    }

    // A copy of the wheel logo that can travel above the card, plus its path to the centre.
    function createFlyer() {
        const from = source.getBoundingClientRect();
        const flyer = source.cloneNode(true);
        flyer.classList.add('flyer');
        Object.assign(flyer.style, {
            left: `${from.left}px`,
            top: `${from.top}px`,
            width: `${from.width}px`,
            height: `${from.height}px`,
        });
        dialog.append(flyer);

        const dx = window.innerWidth / 2 - (from.left + from.width / 2);
        const dy = window.innerHeight / 2 - (from.top + from.height / 2);
        return { flyer, centred: `translate(${dx}px, ${dy}px) scale(${FLY_SCALE})` };
    }

    // The logo flies to the centre, then the card grows out of that circle.
    async function open({ project, badge }) {
        if (busy || dialog.open) return;
        busy = true;
        fill(project, badge);
        source = badge;
        card.style.visibility = 'hidden';
        dialog.showModal();
        document.documentElement.classList.add('modal-open');

        if (!reduceMotion.matches) {
            const { flyer, centred } = createFlyer();
            await finished(
                flyer.animate([{ transform: 'none' }, { transform: centred }], {
                    duration: FLY_MS,
                    easing: EASE,
                    fill: 'forwards',
                })
            );

            card.style.visibility = '';
            card.animate(
                [
                    { clipPath: circle(), opacity: 0.4 },
                    { clipPath: 'circle(100% at 50% 50%)', opacity: 1 },
                ],
                { duration: EXPAND_MS, easing: EASE }
            );
            await finished(
                flyer.animate(
                    [
                        { transform: centred, opacity: 1 },
                        { transform: centred, opacity: 0 },
                    ],
                    { duration: CLOSE_MS, fill: 'forwards' }
                )
            );
            flyer.remove();
        }

        card.style.visibility = '';
        busy = false;
    }

    // Reverse of opening: the card shrinks into the logo, which then flies home.
    async function close() {
        if (busy || !dialog.open) return;
        busy = true;
        if (!reduceMotion.matches) {
            // Measured now, so a rotated or resized screen still gets the right path.
            const { flyer, centred } = createFlyer();
            await Promise.all([
                finished(
                    card.animate(
                        [
                            { clipPath: 'circle(100% at 50% 50%)', opacity: 1 },
                            { clipPath: circle(), opacity: 0 },
                        ],
                        { duration: CLOSE_MS, easing: EASE, fill: 'forwards' }
                    )
                ),
                finished(
                    flyer.animate(
                        [
                            { transform: centred, opacity: 0 },
                            { transform: centred, opacity: 1 },
                        ],
                        { duration: CLOSE_MS, fill: 'forwards' }
                    )
                ),
            ]);
            dialog.classList.add('is-closing');
            await finished(
                flyer.animate([{ transform: centred }, { transform: 'none' }], {
                    duration: FLY_MS,
                    easing: EASE,
                    fill: 'forwards',
                })
            );
            flyer.remove();
        }
        dialog.close();
        card.getAnimations().forEach((animation) => animation.cancel());
        dialog.classList.remove('is-closing');
        busy = false;
    }

    window.addEventListener('projectopen', ({ detail }) => open(detail));
    dialog.querySelector('.modal-close').addEventListener('click', close);
    dialog.addEventListener('click', ({ target }) => {
        if (target === dialog) close();
    });
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        close();
    });
    dialog.addEventListener('close', () => {
        document.documentElement.classList.remove('modal-open');
    });
})();
