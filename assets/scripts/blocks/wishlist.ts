import { ToastSource } from '~/scripts/types';
import {
    emit,
    failureText,
    forgetFailures,
    MinoApiError,
    on,
    rest,
    withLoading,
} from '~/scripts/utils';

import { rememberedWishlist, rememberWishlist } from './wishlist-memory';

const TOGGLE_SELECTOR = '[data-mino-wishlist-toggle]';

let latest: Promise<void> = Promise.resolve();

interface WishlistResponse {
    ids: number[];
}

interface Wish {
    productId: number;
    photo?: string;
    place?: number;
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

function photoBeside(button: HTMLElement): string | undefined {
    let place = button.parentElement;
    while (place && place !== document.body) {
        const photo = place.querySelector('img');
        if (photo) {
            return photo.currentSrc || photo.src;
        }
        place = place.parentElement;
    }

    return undefined;
}

function queue(wish: Wish, isRemoved: boolean): Promise<void> {
    latest = latest.then(() => change(wish, isRemoved));

    return latest;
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
    const active = button.getAttribute('aria-pressed') === 'true';
    const photo = photoBeside(button);
    const wish: Wish = photo ? { photo, productId } : { productId };
    await withLoading(button, () => queue(wish, active));
    if (
        hadFocus &&
        button.isConnected &&
        document.activeElement === document.body
    ) {
        button.focus({ preventScroll: true });
    }
}

async function change(
    { photo, place, productId }: Wish,
    active: boolean,
): Promise<void> {
    const formerPlace = window.MinoData.wishlistIds.indexOf(productId);
    try {
        const response = active
            ? await rest<WishlistResponse>(
                  `wishlist/${productId}`,
                  { method: 'DELETE' },
                  { dedupe: true },
              )
            : await rest<WishlistResponse>(
                  'wishlist',
                  {
                      method: 'POST',
                      body: { product_id: productId, place },
                  },
                  { dedupe: true },
              );

        forgetFailures(ToastSource.Wishlist);
        window.MinoData.wishlistIds = response.ids;
        rememberWishlist(response.ids);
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
            ...(photo ? { photo } : {}),
            ...(active
                ? {
                      undo: () =>
                          void queue(
                              {
                                  productId,
                                  ...(photo ? { photo } : {}),
                                  ...(formerPlace >= 0
                                      ? { place: formerPlace }
                                      : {}),
                              },
                              false,
                          ),
                  }
                : {}),
        });
    } catch (error) {
        const status = error instanceof MinoApiError ? error.status : 0;
        emit('mino:toast', {
            source: ToastSource.Wishlist,
            stays: status === 401,
            type: status === 401 ? 'info' : 'error',
            message:
                status === 401
                    ? window.MinoData.i18n.wishlistLogin
                    : failureText(error),
        });
    }
}

function follow(): void {
    const ids = rememberedWishlist();
    const { wishlistIds } = window.MinoData;
    if (!ids || ids.join() === wishlistIds.join()) {
        return;
    }

    window.MinoData.wishlistIds = ids;
    syncButtons(ids);
    emit('mino:wishlist:elsewhere', {});
}

function init(): void {
    syncWishlist();
    rememberWishlist(window.MinoData.wishlistIds);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            follow();
        }
    });
    window.addEventListener('focus', follow);
    window.addEventListener('pageshow', ({ persisted }) => {
        if (persisted) {
            follow();
        }
    });

    on('mino:cart:updated', syncWishlist);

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
