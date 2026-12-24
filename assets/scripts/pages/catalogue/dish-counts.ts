import type { CartItem, CartResponse } from '~/scripts/types';

import { QuantityChanges } from '~/scripts/pages/cart/quantity-changes';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    changeText,
    coverCart,
    emit,
    emitCartErrorToast,
    on,
    readAnalyticsItem,
} from '~/scripts/utils';

enum CountSelector {
    Count = '[data-mino-dish-count]',
    Add = '[data-mino-dish-add]',
    Less = '[data-mino-dish-less]',
    More = '[data-mino-dish-more]',
    Number = '[data-mino-dish-number]',
    Tile = '[data-mino-analytics-item]',
}

interface Line {
    key: string;
    quantity: number;
}

const FILLED_CLASS = 'mino-dish-count--filled';
const SINGLE_CLASS = 'mino-dish-count--single';

export class DishCounts {
    private readonly lines = new Map<string, Line>();

    private readonly changes = new QuantityChanges({
        cover: () => coverCart(CartAction.Update),
        refuse: emitCartErrorToast,
        send: (id, quantity) => this.send(id, quantity),
        settle: (id, isRefused) => this.settle(id, isRefused),
    });

    public constructor(
        private readonly root: HTMLElement,
        private readonly outdated: () => void,
    ) {
        root.addEventListener('click', ({ target }) => {
            if (target instanceof Element) {
                this.click(target);
            }
        });
        on('mino:cart:added', ({ productId, quantity }) =>
            this.count(String(productId), quantity),
        );
        on('mino:cart:restored', ({ item }) => this.restore(item));
        on('mino:cart:removed', ({ item }) =>
            this.count(item.item_id, -item.quantity),
        );
        on('mino:results:replaced', () => this.read());
        this.read();
    }

    private read(): void {
        for (const count of this.counts()) {
            const { minoDishCount: id = '' } = count.dataset;
            const wanted = this.changes.wanted(id);
            if (wanted === null) {
                this.lines.set(id, {
                    key: count.dataset.minoDishKey ?? '',
                    quantity: Number(count.dataset.minoDishQuantity),
                });
            } else {
                this.show(id, wanted);
            }
        }
    }

    private click(target: Element): void {
        const count = target.closest<HTMLElement>(CountSelector.Count);
        const id = count?.dataset.minoDishCount;
        const step = target.closest(CountSelector.Less)
            ? -1
            : target.closest(`${CountSelector.Add}, ${CountSelector.More}`)
              ? 1
              : 0;
        if (!count || id === undefined || step === 0) {
            return;
        }

        const quantity = Math.max(
            0,
            (this.changes.wanted(id) ?? this.lines.get(id)?.quantity ?? 0) +
                step,
        );
        this.changes.want(id, quantity);
        this.show(id, quantity);
        const next =
            quantity === 0
                ? CountSelector.Add
                : step > 0
                  ? CountSelector.More
                  : CountSelector.Less;
        count.querySelector<HTMLElement>(next)?.focus({ preventScroll: true });
    }

    private async send(id: string, quantity: number): Promise<void> {
        const line = this.lines.get(id) ?? { key: '', quantity: 0 };
        if (line.quantity === quantity) {
            return;
        }

        const response = await this.request(id, line, quantity);
        applyCartResponse(response);
        const inCart = this.inCart(response) ?? quantity;
        this.lines.set(id, {
            key: quantity === 0 ? '' : (response.addedItemKey ?? line.key),
            quantity: inCart,
        });
        this.changes.correct(id, inCart - quantity);
        this.report(id, quantity - line.quantity);
    }

    private inCart({ addedItemKey, items }: CartResponse): number | undefined {
        return addedItemKey
            ? items.find(({ key }) => key === addedItemKey)?.qty
            : undefined;
    }

    private request(
        id: string,
        { key }: Line,
        quantity: number,
    ): Promise<CartResponse> {
        if (key === '') {
            return ajax<CartResponse>(CartAction.Add, {
                product_id: Number(id),
                quantity,
            });
        }

        return quantity === 0
            ? ajax<CartResponse>(CartAction.Remove, { cart_item_key: key })
            : ajax<CartResponse>(CartAction.Update, {
                  cart_item_key: key,
                  quantity,
              });
    }

    private restore({ key, productId, qty }: CartItem): void {
        const id = String(productId);
        const isCounted = this.counts(id).length > 0;
        if (isCounted && qty !== undefined) {
            this.lines.set(id, { key, quantity: qty });
            this.show(id, qty);
        }
    }

    private settle(id: string, isRefused: boolean): void {
        this.show(id, this.lines.get(id)?.quantity ?? 0);
        if (isRefused) {
            this.outdated();
        }
    }

    private report(id: string, delta: number): void {
        const tile = this.counts(id)[0]?.closest<HTMLElement>(
            CountSelector.Tile,
        );
        const item = tile ? readAnalyticsItem(tile) : null;
        if (item === null) {
            return;
        }

        if (delta > 0) {
            emit('mino:cart:added', {
                name: item.item_name,
                productId: Number(item.item_id),
                quantity: delta,
                unitPrice: item.price,
                variationId: 0,
            });
        } else {
            emit('mino:cart:removed', { item: { ...item, quantity: -delta } });
        }
    }

    private count(id: string, delta: number): void {
        this.root
            .querySelectorAll<HTMLElement>(
                `[data-mino-dish-badge="${CSS.escape(id)}"]`,
            )
            .forEach((badge) => {
                const quantity = Math.max(0, Number(badge.textContent) + delta);
                changeText(badge, String(quantity));
                badge.hidden = quantity === 0;
            });
    }

    private show(id: string, quantity: number): void {
        for (const count of this.counts(id)) {
            count.classList.toggle(FILLED_CLASS, quantity > 0);
            count.classList.toggle(SINGLE_CLASS, quantity === 1);
            const number = count.querySelector(CountSelector.Number);
            const less = count.querySelector(CountSelector.Less);
            if (number) {
                changeText(number, String(quantity));
            }
            less?.setAttribute(
                'aria-label',
                (quantity > 1
                    ? count.dataset.minoDishLessLabel
                    : count.dataset.minoDishRemoveLabel) ?? '',
            );
        }
    }

    private counts(id?: string): HTMLElement[] {
        return [
            ...this.root.querySelectorAll<HTMLElement>(
                id === undefined
                    ? CountSelector.Count
                    : `[data-mino-dish-count="${CSS.escape(id)}"]`,
            ),
        ];
    }
}
