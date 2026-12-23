import { ScrollLock } from '~/scripts/utils';

const locks = new WeakMap<HTMLElement, ScrollLock>();

function initModalScroll(): void {
    document.addEventListener('show.bs.modal', ({ target }) => {
        if (!(target instanceof HTMLElement)) {
            return;
        }

        document.body.classList.add('modal-open');
        const lock = locks.get(target) ?? new ScrollLock(target);
        locks.set(target, lock);
        lock.lock();
    });
    document.addEventListener('hidden.bs.modal', ({ target }) => {
        if (target instanceof HTMLElement) {
            locks.get(target)?.release();
        }
    });
}

initModalScroll();
