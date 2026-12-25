(function () {
    /** @type {Record<string, string>} */
    const parts = {
        header: '[data-mino-header-bar-open]',
        app: 'button[data-mino-quick-view], [data-mino-bundle-add], [data-mino-wishlist-toggle], [data-mino-map-show], [data-mino-coupon-apply], [data-mino-coupon-remove], [data-mino-loyalty-apply], a[href*="action=mino_reorder"]',
        page: '[data-mino-qty-decrease], [data-mino-qty-increase], [data-mino-cart-remove], [data-mino-cart-bundle-remove], [data-mino-dish-add], [data-mino-dish-less], [data-mino-dish-more], [data-mino-product-order] [type="submit"], [data-mino-catalogue-filters-open], [data-mino-catalogue-sheet-open], [data-mino-catalogue-loupe], [data-mino-menu-filter]',
    };
    const counting =
        '[data-mino-qty-decrease], [data-mino-qty-increase], [data-mino-dish-add], [data-mino-dish-less], [data-mino-dish-more]';
    const onlyLast = 'header';
    const followers = 'a[href], [type="submit"]';
    const scripted = 'button[type="button"]';
    const messages = '[data-mino-toasts]';
    const mainPart = 'app';
    const mainScript = 'mino-scripts-js';
    const longestWait = 20000;
    const longestSending = 30000;
    const pressable =
        'a[href], button, input, label, select, summary, textarea';
    const untilClick = 100;
    const waiting = new Set(Object.keys(parts));
    /** @type {Set<string>} */
    const missing = new Set();
    /** @type {WeakSet<EventTarget>} */
    const sending = new WeakSet();
    /** @type {{ control: Element, part: string }[]} */
    let kept = [];
    /** @type {Animation[]} */
    let halted = [];

    /** @param {Element} target */
    function partOf(target) {
        for (const part of waiting) {
            const control = target.closest(parts[part] ?? '');
            if (control) return { control, part };
        }
        const button = missing.has(mainPart) && target.closest(scripted);
        if (button && !button.closest(messages))
            return { control: button, part: mainPart };
        const last = kept.at(-1);
        const control = last && target.closest(followers);
        return control ? { control, part: last.part } : null;
    }

    function explain() {
        if (!waiting.has(mainPart)) {
            document.dispatchEvent(new CustomEvent('mino:part:missing'));
            return;
        }
        const region = document.querySelector(messages);
        const card = region?.querySelector('template[data-mino-toast-missing]');
        const stack = region?.querySelector('[data-mino-toasts-stack]');
        if (!(card instanceof HTMLTemplateElement) || !stack) return;
        stack.replaceChildren(document.importNode(card.content, true));
        region?.classList.add('mino-toasts--alone');
    }

    /** @param {MouseEvent} event */
    function keep(event) {
        if (
            !event.isTrusted ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !(event.target instanceof Element)
        )
            return;
        const early = partOf(event.target);
        if (!early) return;
        const isMissing = missing.has(early.part);
        if (isMissing && early.control.matches(followers)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isMissing) {
            explain();
            return;
        }
        if (!early.control.matches(counting))
            kept = kept.filter(
                ({ control, part }) =>
                    control !== early.control &&
                    (part !== early.part || part !== onlyLast),
            );
        kept.push(early);
        if (early.control.matches('.mino-action'))
            early.control.setAttribute('aria-busy', 'true');
    }

    /** @param {(early: { control: Element, part: string }) => boolean} isChosen */
    function take(isChosen) {
        const taken = kept.filter(isChosen);
        kept = kept.filter((early) => !isChosen(early));
        for (const { control } of taken) control.removeAttribute('aria-busy');
        return taken.map(({ control }) => control);
    }

    /** @param {Element} control */
    function press(control) {
        if (control instanceof HTMLElement && control.isConnected)
            control.click();
    }

    /** @param {string} part */
    function ready(part) {
        waiting.delete(part);
        missing.delete(part);
        take((early) => !waiting.has(early.part)).forEach(press);
        if (waiting.size === 0) window.removeEventListener('click', keep, true);
    }

    /** @param {string} part */
    function failed(part) {
        if (!waiting.has(part)) return;
        missing.add(part);
        const lost = take((early) => early.part === part);
        const followed = lost.filter((control) => control.matches(followers));
        followed.forEach(press);
        if (lost.length > followed.length) explain();
    }

    function failedWaiting() {
        [...waiting].forEach(failed);
    }

    function moveOn() {
        for (const animation of halted)
            if (animation.playState === 'paused') animation.play();
        halted = [];
    }

    /** @param {Animation} animation */
    function isSliding({ effect, playState }) {
        return (
            playState === 'running' &&
            effect?.getTiming().iterations !== Infinity
        );
    }

    /** @param {Element | null} part */
    function isOnTheWay(part) {
        while (part) {
            if (part.getAnimations().some(isSliding)) return true;
            part = part.parentElement;
        }
        return false;
    }

    /** @param {PointerEvent} event */
    function standStill({ isPrimary, target }) {
        if (!isPrimary || !(target instanceof Element)) return;
        moveOn();
        if (!isOnTheWay(target.closest(pressable))) return;
        halted = document
            .getAnimations()
            .filter(
                (animation) =>
                    !(animation instanceof CSSTransition) &&
                    isSliding(animation),
            );
        for (const animation of halted) animation.pause();
    }

    window.minoEarlyClicks = { failed, ready };
    window.addEventListener('pointerdown', standStill, true);
    window.addEventListener('pointercancel', moveOn);
    window.addEventListener('pointerup', () =>
        window.setTimeout(moveOn, untilClick),
    );
    window.addEventListener('click', keep, true);
    window.addEventListener('click', (event) => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('[data-mino-reload]')) {
            event.preventDefault();
            window.location.reload();
        } else if (
            waiting.has(mainPart) &&
            event.target.closest('[data-mino-toast-close]')
        )
            event.target.closest('[data-mino-toast]')?.remove();
    });
    window.addEventListener('submit', (event) => {
        const form = event.target;
        if (!waiting.has(mainPart) || event.defaultPrevented || !form) return;
        if (sending.has(form)) {
            event.preventDefault();
            return;
        }
        sending.add(form);
        window.setTimeout(() => sending.delete(form), longestSending);
    });
    window.addEventListener('pageshow', ({ persisted }) => {
        if (persisted)
            for (const form of document.forms) sending.delete(form);
    });
    window.addEventListener(
        'error',
        ({ target }) => {
            if (target instanceof HTMLScriptElement && target.id === mainScript)
                failedWaiting();
        },
        true,
    );
    window.setTimeout(failedWaiting, longestWait);
})();
