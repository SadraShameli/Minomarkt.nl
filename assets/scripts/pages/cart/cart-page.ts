import type { CartResponse } from '~/scripts/types';

import { CART_PAGE_BODY_SELECTOR } from '~/scripts/types';

import { patchChildren } from './patch';
import { confirmedQuantity, showQuantity } from './quantity-field';

const ROW_SELECTOR = '[data-mino-cart-row]';
const HEADING_SELECTOR = '[data-mino-cart-heading]';
const TOTAL_SELECTOR = '[data-mino-cart-total]';
const BAR_SELECTOR = '[data-mino-cart-bar]';
const BAR_TOTAL_SELECTOR = '[data-mino-cart-bar-total]';
const CHECKOUT_SELECTOR = '[data-mino-cart-checkout]';
const PRICES_SELECTOR = '[data-mino-summary="cart"]';
const FOOTER_SELECTOR = '.mino-footer';
const WHEN_SELECTOR = '[data-mino-cart-when]';
const WHEN_EMPTY = 'empty';
const PASSED_CLASS = 'mino-cart-bar--passed';

export class CartPage {
    private readonly rivals = new Set<Element>();

    private readonly rivalView = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
            if (isIntersecting) {
                this.rivals.add(target);
            } else {
                this.rivals.delete(target);
            }
        }
        this.bar?.classList.toggle(PASSED_CLASS, this.rivals.size > 0);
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

    public get isEmpty(): boolean {
        return this.body.querySelector(CHECKOUT_SELECTOR) === null;
    }

    public rowOf(element: Element): HTMLElement | null {
        return element.closest<HTMLElement>(ROW_SELECTOR);
    }

    public row(key: string): HTMLElement | null {
        return this.body.querySelector<HTMLElement>(
            `[data-mino-cart-row="${CSS.escape(key)}"]`,
        );
    }

    public rowWith(key: string): HTMLElement | null {
        return this.body.querySelector<HTMLElement>(
            `[data-mino-cart-keys~="${CSS.escape(key)}"]`,
        );
    }

    public rename(oldKey: string, newKey: string): void {
        const row = this.row(oldKey);
        if (row) {
            row.dataset.minoCartRow = newKey;
        }
    }

    public show({ cartPageHtml }: CartResponse): void {
        if (cartPageHtml === '') {
            return;
        }

        const next = document.createElement('div');
        next.innerHTML = cartPageHtml;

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

    public focusHeading(): void {
        this.body
            .querySelector<HTMLElement>(HEADING_SELECTOR)
            ?.focus({ preventScroll: true });
    }

    private showAround(): void {
        const { isEmpty } = this;
        const checkout = this.body.querySelector(CHECKOUT_SELECTOR);
        if (this.bar) {
            this.bar.hidden = isEmpty;
        }
        document
            .querySelectorAll<HTMLElement>(WHEN_SELECTOR)
            .forEach((element) => {
                element.hidden =
                    isEmpty !== (element.dataset.minoCartWhen === WHEN_EMPTY);
            });
        this.rivalView.disconnect();
        this.rivals.clear();
        const footer = document.querySelector(FOOTER_SELECTOR);
        const prices = this.body.querySelector(PRICES_SELECTOR);
        for (const rival of [prices, checkout, footer]) {
            if (rival) {
                this.rivalView.observe(rival);
            }
        }
        this.showTotal();
    }
}
