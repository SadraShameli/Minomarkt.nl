const STORAGE_KEY = 'mino-wishlist';
const LOGGED_IN = '.logged-in';

function isIds(value: unknown): value is number[] {
    return Array.isArray(value) && value.every((id) => typeof id === 'number');
}

export function rememberWishlist(ids: readonly number[]): void {
    try {
        if (document.body.matches(LOGGED_IN)) {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
        } else {
            window.localStorage.removeItem(STORAGE_KEY);
        }
    } catch {
        return;
    }
}

export function rememberedWishlist(): number[] | null {
    try {
        const ids: unknown = JSON.parse(
            window.localStorage.getItem(STORAGE_KEY) ?? 'null',
        );

        return isIds(ids) && document.body.matches(LOGGED_IN) ? ids : null;
    } catch {
        return null;
    }
}
