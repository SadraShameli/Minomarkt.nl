export function keepFocusInView(row: HTMLElement): void {
    row.addEventListener('focusin', ({ target }) => {
        if (!(target instanceof Element) || !target.matches(':focus-visible')) {
            return;
        }

        const inset = parseFloat(getComputedStyle(row).paddingLeft);
        const edge = row.getBoundingClientRect();
        const box = target.getBoundingClientRect();
        const before = box.left - edge.left - inset;
        const after = box.right - edge.right + inset;

        if (before < 0) {
            row.scrollBy({ behavior: 'instant', left: before });
        } else if (after > 0) {
            row.scrollBy({
                behavior: 'instant',
                left: Math.min(before, after),
            });
        }
    });
}
