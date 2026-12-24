const STATUS_SELECTOR = '[data-mino-cart-status]';
const COUNT_SELECTOR = '[data-mino-cart-count]';
const TOTAL_SELECTOR = '[data-mino-summary-total]';

function textOf(element: Element | null): string {
    return element?.textContent?.trim().replace(/\s+/g, ' ') ?? '';
}

export function announce(message: string): void {
    const status = document.querySelector<HTMLElement>(STATUS_SELECTOR);
    if (!status) {
        return;
    }
    status.textContent = '';
    window.requestAnimationFrame(() => {
        status.textContent = message;
    });
}

export function announceTotals(message: string): void {
    const totals = [COUNT_SELECTOR, TOTAL_SELECTOR]
        .map((selector) => textOf(document.querySelector(selector)))
        .filter((text) => text !== '');
    announce(
        totals.length === 0 ? message : `${message}: ${totals.join(', ')}`,
    );
}
