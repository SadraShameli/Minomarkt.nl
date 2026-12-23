import type { CartResponse } from '~/scripts/types';

import { CART_PAGE_BODY_SELECTOR } from '~/scripts/types';

import { patchChildren } from './patch';
import { confirmedQuantity, showQuantity } from './quantity-field';
import { type RemovedRow, showUndo } from './removed-row';

const ROW_SELECTOR = '[data-mino-cart-row]';
const HEADING_SELECTOR = '[data-mino-cart-heading]';
const STATUS_SELECTOR = '[data-mino-cart-status]';
const COUNT_SELECTOR = '[data-mino-cart-count]';
const TOTAL_SELECTOR = '[data-mino-cart-total]';
const BAR_SELECTOR = '[data-mino-cart-bar]';
const BAR_TOTAL_SELECTOR = '[data-mino-cart-bar-total]';
const CHECKOUT_SELECTOR = '[data-mino-cart-checkout]';
const WHEN_SELECTOR = '[data-mino-cart-when]';
const WHEN_EMPTY = 'empty';
const PASSED_CLASS = 'mino-cart-bar--passed';

export class CartPage {
    public removed: RemovedRow | null = null;

    private readonly checkoutView = new IntersectionObserver(([entry]) => {
        this.bar?.classList.toggle(
            PASSED_CLASS,
            entry?.isIntersecting ?? false,
        );
    });

    private readonly bar = document.querySelector<HTMLElement>(BAR_SELECTOR);

    private constructor(
        public readonly body: HTMLElement,
        private readonly wantedQuantity: (key: string) => number | null,
    ) {
        this.showAround();
    }

    public static find(
        root: HTMLElement,
        wantedQuantity: (key: string) => number | null,
    ): CartPage | null {
        const body = root.querySelector<HTMLElement>(CART_PAGE_BODY_SELECTOR);

        return body ? new CartPage(body, wantedQuantity) : null;
    }

    public rowOf(element: Element): HTMLElement | null {
        return element.closest<HTMLElement>(ROW_SELECTOR);
    }

    public row(key: string): HTMLElement | null {
        return this.body.querySelector<HTMLElement>(
            `[data-mino-cart-row="${CSS.escape(key)}"]`,
        );
    }

    public show({ cartPageHtml }: CartResponse): void {
        if (cartPageHtml === '') {
            return;
        }

        const next = document.createElement('div');
        next.innerHTML = cartPageHtml;
        if (this.removed) {
            showUndo(next, this.removed);
        }

        const hadFocus = this.body.contains(document.activeElement);
        patchChildren(this.body, next);
        this.body
            .querySelectorAll<HTMLElement>(ROW_SELECTOR)
            .forEach((row) => this.showRow(row));
        this.showAround();
        if (hadFocus && !this.body.contains(document.activeElement)) {
            this.focusHeading();
        }
    }

    public showRow(row: HTMLElement): void {
        const confirmed = confirmedQuantity(row);
        if (confirmed > 0) {
            showQuantity(
                row,
                this.wantedQuantity(row.dataset.minoCartRow ?? '') ?? confirmed,
            );
        }
    }

    public showTotal(): void {
        const barTotal =
            this.bar?.querySelector<HTMLElement>(BAR_TOTAL_SELECTOR);
        const total = this.body.querySelector<HTMLElement>(TOTAL_SELECTOR);
        if (barTotal && total) {
            barTotal.innerHTML = total.innerHTML;
        }
    }

    public announce(message: string): void {
        const status = document.querySelector<HTMLElement>(STATUS_SELECTOR);
        if (!status) {
            return;
        }
        status.textContent = '';
        window.requestAnimationFrame(() => {
            status.textContent = message;
        });
    }

    public announceTotals(message: string): void {
        const count = this.body.querySelector(COUNT_SELECTOR)?.textContent;
        const total = this.body.querySelector(TOTAL_SELECTOR);
        this.announce(
            count && total
                ? `${message}: ${count.trim()}, ${total.previousElementSibling?.textContent?.trim() ?? ''} ${total.textContent?.trim() ?? ''}`
                : message,
        );
    }

    public focusHeading(): void {
        this.body
            .querySelector<HTMLElement>(HEADING_SELECTOR)
            ?.focus({ preventScroll: true });
    }

    private showAround(): void {
        const checkout = this.body.querySelector(CHECKOUT_SELECTOR);
        const isEmpty = checkout === null;
        if (this.bar) {
            this.bar.hidden = isEmpty;
        }
        document
            .querySelectorAll<HTMLElement>(WHEN_SELECTOR)
            .forEach((element) => {
                element.hidden =
                    isEmpty !== (element.dataset.minoCartWhen === WHEN_EMPTY);
            });
        this.checkoutView.disconnect();
        if (checkout) {
            this.checkoutView.observe(checkout);
        }
        this.showTotal();
    }
}
