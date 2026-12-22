import {
    emit,
    MinoApiError,
    MOTION_QUERY,
    on,
    rest,
    withLoading,
} from '~/scripts/utils';

const TOGGLE_SELECTOR = '[data-mino-wishlist-toggle]';
const ITEM_SELECTOR = '[data-mino-wishlist-item]';
const LEAVE_DURATION = 300;

interface WishlistResponse {
    ids: number[];
}

function syncButtons(ids: number[]): void {
    const set = new Set(ids);
    for (const button of document.querySelectorAll<HTMLElement>(
        TOGGLE_SELECTOR,
    )) {
        const id = Number.parseInt(
            button.dataset.minoWishlistToggle ?? '0',
            10,
        );
        button.setAttribute('aria-pressed', set.has(id) ? 'true' : 'false');
    }
}

export function syncWishlist(): void {
    syncButtons(window.MinoData.wishlistIds ?? []);
}

function findItem(productId: number): HTMLElement | null {
    return document.querySelector<HTMLElement>(
        `[data-mino-wishlist-item="${productId}"]`,
    );
}

async function fadeOut(item: HTMLElement): Promise<void> {
    item.inert = true;
    if (!window.matchMedia(MOTION_QUERY).matches) {
        return;
    }

    await item.animate([{ opacity: 0, scale: 0.94 }], {
        duration: LEAVE_DURATION,
        easing: 'ease',
        fill: 'forwards',
    }).finished;
}

function findNeighbour(
    grid: HTMLElement,
    item: HTMLElement,
): HTMLElement | null {
    const items = [...grid.querySelectorAll<HTMLElement>(ITEM_SELECTOR)].filter(
        (candidate) => candidate === item || !candidate.inert,
    );
    const index = items.indexOf(item);

    return items[index + 1] ?? items[index - 1] ?? null;
}

function showEmpty(grid: HTMLElement, moveFocus: boolean): void {
    grid.hidden = true;
    const empty = grid.parentElement?.querySelector<HTMLElement>(
        '[data-mino-wishlist-empty]',
    );
    if (!empty) {
        return;
    }

    empty.hidden = false;
    if (moveFocus) {
        empty.tabIndex = -1;
        empty.focus({ preventScroll: true });
        empty.scrollIntoView({ block: 'nearest' });
    }
}

async function removeItem(item: HTMLElement): Promise<void> {
    const grid = item.closest<HTMLElement>('[data-mino-wishlist-grid]');
    if (!grid) {
        return;
    }

    await fadeOut(item);

    const neighbour = findNeighbour(grid, item);
    const moveFocus =
        document.activeElement === null ||
        document.activeElement === document.body ||
        item.contains(document.activeElement);
    item.remove();

    if (!grid.querySelector(ITEM_SELECTOR)) {
        showEmpty(grid, moveFocus);
    } else if (moveFocus) {
        neighbour
            ?.querySelector<HTMLElement>(TOGGLE_SELECTOR)
            ?.focus({ preventScroll: true });
    }
}

async function toggle(button: HTMLElement): Promise<void> {
    const productId = Number.parseInt(
        button.dataset.minoWishlistToggle ?? '0',
        10,
    );
    if (productId <= 0 || button.getAttribute('aria-busy') === 'true') {
        return;
    }

    const hadFocus = document.activeElement === button;
    await withLoading(button, () => request(button, productId));
    if (
        hadFocus &&
        button.isConnected &&
        document.activeElement === document.body
    ) {
        button.focus({ preventScroll: true });
    }
}

async function request(button: HTMLElement, productId: number): Promise<void> {
    const active = button.getAttribute('aria-pressed') === 'true';

    try {
        const response = active
            ? await rest<WishlistResponse>(
                  `wishlist/${productId}`,
                  { method: 'DELETE' },
                  { dedupe: true },
              )
            : await rest<WishlistResponse>(
                  'wishlist',
                  { method: 'POST', body: { product_id: productId } },
                  { dedupe: true },
              );

        window.MinoData.wishlistIds = response.ids;
        syncButtons(response.ids);

        emit(active ? 'mino:wishlist:removed' : 'mino:wishlist:added', {
            productId,
        });
        emit('mino:wishlist:updated', { ids: response.ids });
        emit('mino:toast', {
            type: 'success',
            message: active
                ? window.MinoData.i18n.wishlistRemoved
                : window.MinoData.i18n.wishlistAdded,
        });

        const item = active ? findItem(productId) : null;
        if (item) {
            await removeItem(item);
        }
    } catch (error) {
        const status = error instanceof MinoApiError ? error.status : 0;
        emit('mino:toast', {
            type: status === 401 ? 'info' : 'error',
            message:
                status === 401
                    ? 'Log in om je verlanglijst te gebruiken.'
                    : window.MinoData.i18n.error,
        });
    }
}

function init(): void {
    syncWishlist();

    on('mino:cart:updated', syncWishlist);

    document.addEventListener('shown.bs.modal', syncWishlist);

    document.addEventListener('click', (event) => {
        const target = event.target as HTMLElement | null;
        const button = target?.closest<HTMLElement>(TOGGLE_SELECTOR);
        if (button) {
            void toggle(button);
        }
    });
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
