import { fold } from '~/scripts/utils';

enum MoreSelector {
    Head = '[data-mino-menu-head]',
    Button = '[data-mino-menu-more]',
    Label = '[data-mino-menu-more-label]',
}

const OPEN_CLASS = 'is-open';

function toggle(button: HTMLElement): void {
    const head = button.closest<HTMLElement>(MoreSelector.Head);
    const label = button.querySelector(MoreSelector.Label);
    if (!head || !label) {
        return;
    }

    const opens = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(opens));
    label.textContent =
        (opens
            ? button.dataset.minoMenuMoreOpen
            : button.dataset.minoMenuMoreClosed) ?? '';
    fold({
        box: head,
        opens,
        show: (visible) => {
            head.classList.toggle(OPEN_CLASS, visible);
        },
    });
}

export function initMoreText(root: HTMLElement): void {
    root.addEventListener('click', ({ target }) => {
        const button =
            target instanceof Element
                ? target.closest<HTMLElement>(MoreSelector.Button)
                : null;
        if (button) {
            toggle(button);
        }
    });
}
