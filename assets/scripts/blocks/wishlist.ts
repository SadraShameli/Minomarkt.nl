import { emit, MinoApiError, on, rest, withLoading } from '~/scripts/utils';

const TOGGLE_SELECTOR = '[data-mino-wishlist-toggle]';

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
