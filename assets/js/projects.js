/* File: assets/js/projects.js */
(() => {
    'use strict';

    /* Add a project here and its button appears automatically.
       logo: image path. Initials show until the file exists.
       url:  public https link. Leave empty to show the button as not yet linked. */
    const PROJECTS = [
        {
            name: 'Sense',
            year: 2026,
            summary:
                'Chrome extension for side-by-side responsive previews across mobile, tablet, laptop, and desktop viewports, complete with screenshots and design-error checks.',
            initials: 'S',
            logo: 'assets/img/logos/sense.png',
            url: 'https://chromewebstore.google.com/detail/jfdgdlnpgfhdlkgficlfbfkcmpfnilke?utm_source=item-share-cb',
        },
        // Hosting is suspended: restore by adding the url and removing the note.
        {
            name: 'Humanity',
            year: 2026,
            summary:
                'Kindness-first social web app designed to share everyday acts of goodwill and restore faith in people.',
            initials: 'H',
            logo: 'assets/img/logos/humanity.png',
            url: '',
            note: 'Under maintenance',
        },
        {
            name: 'YukoNa',
            year: 2026,
            summary:
                'Career decision web app with a burnout tracker to help workers weigh staying vs. resigning, paired with a resume builder, mock interviews (technical, behavioral, situational), job platforms, and curated books and videos.',
            initials: 'Y',
            logo: 'assets/img/logos/yukona.png',
            url: 'https://yukona.mbgwebapp.com/',
        },
        {
            name: 'resum.io',
            year: 2026,
            summary:
                'Free ATS-friendly resume builder integrated with YukoNa to help job seekers prepare applications smoothly.',
            initials: 'R',
            logo: 'assets/img/logos/resum.io.png',
            url: 'https://resum.io.mbgwebapp.com/',
        },
        {
            name: '3290',
            year: 2026,
            summary:
                '2D space-shooter web game where you defend Earth against unidentified waves and bosses.',
            initials: '32',
            logo: 'assets/img/logos/3290.webp',
            url: 'https://3290.mbgwebapp.com/',
        },
    ];

    const MAX_VISIBLE = 4;
    const PHOTO_GAP_PX = 12;
    const DRAG_THRESHOLD_PX = 8;
    const SNAP_MS = 300;
    const MAX_STEP_DEG = 60;
    const GAP_PX = 10;
    const SHOWN_OPACITY = 0.9;
    const STAGGER_MS = 70;

    // The intro count follows the list, so adding a project updates both.
    const count = document.getElementById('projectCount');
    if (count) count.textContent = PROJECTS.length;

    const menu = document.getElementById('projectMenu');
    const portrait = document.getElementById('portrait');
    if (!menu || !portrait) return;

    function createButton(project, index) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'project';
        if (project.note) {
            button.classList.add('is-disabled');
            button.title = project.note;
            button.setAttribute('aria-disabled', 'true');
            button.setAttribute('aria-label', `${project.name}: ${project.note}`);
        } else {
            button.setAttribute('aria-haspopup', 'dialog');
            button.addEventListener('click', (event) => {
                // A swipe that ends on a button is not a click.
                if (event.defaultPrevented) return;
                const badge = button.querySelector('.project-badge');
                window.dispatchEvent(
                    new CustomEvent('projectopen', { detail: { project, badge } })
                );
            });
        }
        item.style.setProperty('--delay', `${index * STAGGER_MS}ms`);

        const badge = document.createElement('span');
        badge.className = 'project-badge';
        badge.textContent = project.initials;
        const logo = new Image();
        logo.alt = '';
        logo.addEventListener('load', () => badge.replaceChildren(logo));
        logo.src = project.logo;

        const name = document.createElement('span');
        name.className = 'project-name';
        name.textContent = project.name;

        button.append(badge, name);
        item.append(button);
        return item;
    }

    const items = PROJECTS.map(createButton);
    menu.querySelector('ul').append(...items);

    const caption = document.querySelector('.portrait-caption');
    const ring = document.querySelector('.portrait-ring');
    const zone = document.createElement('div');
    zone.className = 'project-zone';
    menu.prepend(zone);

    let offset = 0; // rotation, measured in buttons
    let arc = null;
    let drag = null;
    let snapFrame = 0;
    let dragged = false;

    const clamp = (value) => Math.min(1, Math.max(0, value));

    // Positions the buttons on the arc; those past either end fade out and wrap around.
    function paint() {
        if (!arc) return;
        const total = items.length;
        const half = (arc.visible - 1) / 2;
        // Turns by the same angle and in the same direction as the buttons.
        window.dispatchEvent(new CustomEvent('wheelrotate', { detail: offset }));
        if (ring) ring.style.rotate = `${-offset * arc.step}deg`;
        items.forEach((item, i) => {
            const raw = i - offset - half;
            const rel = raw - total * Math.floor((raw + total / 2) / total);
            const angle = ((arc.middle - rel * arc.step) * Math.PI) / 180;
            const opacity = clamp((half + 0.7 - Math.abs(rel)) / 0.7);
            item.style.left = `${arc.x + arc.radius * Math.cos(angle)}px`;
            item.style.top = `${arc.y - arc.radius * Math.sin(angle)}px`;
            item.firstElementChild.style.opacity = opacity;
            item.firstElementChild.style.pointerEvents = opacity > 0.5 ? '' : 'none';
        });
    }

    function layout() {
        // Offsets ignore the slide and shrink transitions, so this is the final spot.
        const stage = portrait.parentElement;
        const diameter = caption.offsetWidth;
        const size = items[0]?.querySelector('.project-badge').offsetWidth ?? 0;
        if (!size) return;
        const radius = diameter / 2 + size * 0.75 + GAP_PX;

        // Slide the photo left just far enough for an even half circle around it.
        const restingX = stage.offsetLeft + stage.offsetWidth - diameter / 2;
        const widest = document.documentElement.clientWidth - radius - size / 2 - GAP_PX;
        const x = Math.min(restingX, widest);
        stage.style.setProperty('--projects-shift', `${restingX - x}px`);

        const bottom = stage.offsetTop + stage.offsetHeight;
        const centerY = bottom - caption.offsetHeight - PHOTO_GAP_PX - diameter / 2;
        const span = 180;
        const fits = Math.floor((radius * span * Math.PI) / 180 / (size + GAP_PX)) + 1;
        const visible = Math.min(fits, MAX_VISIBLE, items.length);
        const step = visible > 1 ? Math.min(MAX_STEP_DEG, span / (visible - 1)) : 0;

        arc = { x, y: centerY, radius, visible, step, middle: 90 };
        Object.assign(zone.style, {
            left: `${x - radius - size}px`,
            top: `${arc.y - radius - size}px`,
            width: `${2 * (radius + size)}px`,
            height: `${radius + size}px`,
        });
        paint();
    }

    function rotateTo(target) {
        cancelAnimationFrame(snapFrame);
        const from = offset;
        const start = performance.now();
        const tick = (now) => {
            const t = clamp((now - start) / SNAP_MS);
            offset = from + (target - from) * (1 - (1 - t) ** 3);
            paint();
            if (t < 1) snapFrame = requestAnimationFrame(tick);
        };
        snapFrame = requestAnimationFrame(tick);
    }

    menu.addEventListener('pointerdown', (event) => {
        cancelAnimationFrame(snapFrame);
        dragged = false;
        drag = { x: event.clientX, from: offset };
    });
    window.addEventListener('pointermove', (event) => {
        if (!drag || !arc) return;
        const distance = event.clientX - drag.x;
        if (Math.abs(distance) > DRAG_THRESHOLD_PX) dragged = true;
        if (!dragged) return;
        const stepPx = (arc.radius * arc.step * Math.PI) / 180 || 1;
        offset = drag.from - distance / stepPx;
        paint();
    });
    const release = () => {
        if (!drag) return;
        drag = null;
        rotateTo(Math.round(offset));
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    // A swipe that ends on a button must not open its link.
    menu.addEventListener(
        'click',
        (event) => {
            if (dragged) event.preventDefault();
        },
        true
    );
    menu.addEventListener('dragstart', (event) => event.preventDefault());
    // Stops a mouse drag on the wheel from selecting the text it passes over.
    menu.addEventListener('mousedown', (event) => event.preventDefault());
    menu.addEventListener('keydown', ({ key }) => {
        if (key === 'ArrowLeft') rotateTo(Math.round(offset) - 1);
        if (key === 'ArrowRight') rotateTo(Math.round(offset) + 1);
    });
    menu.addEventListener('focusin', ({ target }) => {
        const index = items.findIndex((item) => item.contains(target));
        // Focus returning from the modal must not move a logo that is already in view.
        if (index >= 0 && target.style.opacity !== '1' && target.matches(':focus-visible'))
            rotateTo(index - 1);
    });

    // Opens as soon as the last contact detail (the phone number) is on screen.
    const phone = [...document.querySelectorAll('#contact [data-reveal]')].pop();

    function update() {
        if (!phone) return;
        const { top, bottom } = phone.getBoundingClientRect();
        const revealed = Number(phone.style.opacity || 1) >= SHOWN_OPACITY;
        const visible = revealed && bottom > 0 && top < window.innerHeight * 0.9;
        // Each visit starts from the first element again.
        if (!visible && menu.classList.contains('is-open')) offset = 0;
        if (visible) layout();
        menu.classList.toggle('is-open', visible);
        document.body.classList.toggle('projects-open', visible);
    }

    window.addEventListener('chaptersrendered', update);
    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('load', update);
})();
