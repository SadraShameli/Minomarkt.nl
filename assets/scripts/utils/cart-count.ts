import { CartWork } from './cart-work';
import { emit, on } from './events';

const COUNT_SELECTOR = '[data-cart-count]';

function cookie(name: string): string {
    return (
        document.cookie
            .split('; ')
            .find((entry) => entry.startsWith(`${name}=`))
            ?.slice(name.length + 1) ?? ''
    );
}

export function cartHash(): string {
    return cookie(window.MinoData.cart.hashCookie);
}

export function cartCount(): number {
    return Number(cookie(window.MinoData.cart.countCookie)) || 0;
}

export function showCartCount(count: number): void {
    document.querySelectorAll<HTMLElement>(COUNT_SELECTOR).forEach((badge) => {
        const text = String(count);
        if (badge.dataset.cartCount !== text) {
            badge.textContent = text;
            badge.dataset.cartCount = text;
        }
        badge.hidden = count <= 0;
    });
}

let known = cartHash();

function remember(): void {
    known = cartHash();
}

function follow(): void {
    const hash = cartHash();
    if (hash === known || CartWork.isRunning) {
        return;
    }

    known = hash;
    showCartCount(cartCount());
    emit('mino:cart:elsewhere', {});
}

on('mino:cart:updated', remember);
on('mino:coupon:updated', remember);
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
