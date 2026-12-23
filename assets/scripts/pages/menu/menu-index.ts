import { ScrollLock } from '~/scripts/utils';

enum IndexSelector {
    Dialog = '[data-mino-menu-index]',
    Open = '[data-mino-menu-index-open]',
    Close = '[data-mino-menu-index-close], a[href]',
}

export function initMenuIndex(root: HTMLElement): void {
    const dialog = root.querySelector<HTMLDialogElement>(IndexSelector.Dialog);
    const opener = root.querySelector<HTMLButtonElement>(IndexSelector.Open);
    if (!dialog || !opener) {
        return;
    }

    const lock = new ScrollLock(dialog);
    opener.addEventListener('click', () => {
        dialog.showModal();
        lock.lock();
    });
    dialog.addEventListener('close', () => lock.release());
    dialog.addEventListener('click', ({ target }) => {
        if (
            target === dialog ||
            (target instanceof Element && target.closest(IndexSelector.Close))
        ) {
            dialog.close();
        }
    });
}
