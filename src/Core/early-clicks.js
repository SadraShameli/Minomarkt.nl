(function () {
    /** @type {Record<string, string>} */
    const parts = {
        header: '[data-mino-header-bar-open]',
        app: 'button[data-mino-quick-view], [data-mino-bundle-add], [data-mino-wishlist-toggle], [data-mino-map-show]',
        page: '[data-mino-qty-decrease], [data-mino-qty-increase], [data-mino-cart-remove], [data-mino-cart-bundle-remove], [data-mino-dish-add], [data-mino-dish-less], [data-mino-dish-more], [data-mino-product-order] [type="submit"], [data-mino-catalogue-filters-open], [data-mino-catalogue-sheet-open], [data-mino-catalogue-loupe], [data-mino-menu-filter]',
    };
    const counting =
        '[data-mino-qty-decrease], [data-mino-qty-increase], [data-mino-dish-add], [data-mino-dish-less], [data-mino-dish-more]';
    const onlyLast = 'header';
    const followers = 'a[href], [type="submit"]';
    const longestWait = 20000;
    const waiting = new Set(Object.keys(parts));
    /** @type {{ control: Element, part: string }[]} */
    let kept = [];

    /** @param {Element} target */
    function partOf(target) {
        for (const part of waiting) {
            const control = target.closest(parts[part] ?? '');
            if (control) return { control, part };
        }
        const last = kept.at(-1);
        const control = last && target.closest(followers);
        return control ? { control, part: last.part } : null;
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
        event.preventDefault();
        event.stopImmediatePropagation();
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

    /** @param {string} part */
    function ready(part) {
        waiting.delete(part);
        const now = kept.filter((early) => !waiting.has(early.part));
        kept = kept.filter((early) => waiting.has(early.part));
        for (const { control } of now) control.removeAttribute('aria-busy');
        for (const { control } of now)
            if (control instanceof HTMLElement && control.isConnected)
                control.click();
        if (waiting.size === 0) window.removeEventListener('click', keep, true);
    }

    window.minoEarlyClicks = { ready };
    window.addEventListener('click', keep, true);
    window.setTimeout(() => [...waiting].forEach(ready), longestWait);
})();
