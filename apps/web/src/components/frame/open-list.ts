const OPEN = ':popover-open';
const OPEN_MARK = 'open';

export function knowsPopover(): boolean {
    return Reflect.has(HTMLElement.prototype, 'popover');
}

export function isListOpen(list: HTMLElement): boolean {
    return knowsPopover() ? list.matches(OPEN) : list.hasAttribute(OPEN_MARK);
}

export function closeList(list: HTMLElement): void {
    if (knowsPopover()) {
        list.hidePopover();
    } else {
        list.removeAttribute(OPEN_MARK);
    }
}

export function turnList(list: HTMLElement): void {
    if (!knowsPopover()) {
        list.toggleAttribute(OPEN_MARK);
    }
}

export function closeListFromOutside(
    button: HTMLElement,
    list: HTMLElement,
): () => void {
    const ended = new AbortController();
    if (!knowsPopover()) {
        const { signal } = ended;
        const isOurs = ({ target }: Event): boolean =>
            target instanceof Node &&
            (list.contains(target) || button.contains(target));
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (!isOurs(event)) {
                    closeList(list);
                }
            },
            { signal },
        );
        document.addEventListener(
            'keydown',
            ({ key }) => {
                if (key === 'Escape' && isListOpen(list)) {
                    closeList(list);
                    button.focus({ preventScroll: true });
                }
            },
            { signal },
        );
    }
    return () => ended.abort();
}
