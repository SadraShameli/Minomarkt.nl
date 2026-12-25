import type { CartResponse, MinoAnalyticsItem } from '~/scripts/types';

import { announce, announceTotals } from '~/scripts/components/cart-status';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    cartCount,
    cartHash,
    coverCart,
    emit,
    emitCartErrorToast,
    holdPress,
    on,
    readAnalyticsItem,
    refreshCart,
    Skeleton,
} from '~/scripts/utils';

import { CartPage } from './cart-page';
import { QuantityChanges } from './quantity-changes';
import {
    allowedQuantity,
    confirmedQuantity,
    typedQuantity,
} from './quantity-field';
import { type RemovedRow, removedRowOf } from './removed-row';

const ROW_SELECTOR = '[data-mino-cart-row]';
const REMOVE_SELECTOR = '[data-mino-cart-remove]';
const PACKAGE_REMOVE_SELECTOR = '[data-mino-cart-bundle-remove]';
const RESTORE_SELECTOR = '[data-mino-cart-restore]';
const EMPTY_SELECTOR = '[data-mino-cart-empty]';
const PACKAGE_ATTRIBUTE = 'data-mino-cart-package';
const PRODUCT_NAME_SEPARATOR = ': ';

function reportChange(
    item: MinoAnalyticsItem | null,
    isPackage: boolean,
    delta: number,
): void {
    if (item === null || delta === 0) {
        return;
    }
    if (delta < 0) {
        emit('mino:cart:removed', { item: { ...item, quantity: -delta } });
    } else if (isPackage) {
        emit('mino:bundle:added', { item: { ...item, quantity: delta } });
    } else {
        emit('mino:cart:added', {
            name: item.item_name,
            productId: Number(item.item_id),
            quantity: delta,
            unitPrice: item.price,
            variationId: 0,
        });
    }
}

class CartActions {
    private readonly page: CartPage | null;

    private readonly changes = new QuantityChanges({
        cover: (key) => this.cover(key),
        refuse: emitCartErrorToast,
        send: (key, quantity) => this.sendQuantity(key, quantity),
        settle: (key, isRefused) => this.settle(key, isRefused),
    });

    public constructor(root: HTMLElement) {
        this.page = CartPage.find(root, (key) => this.changes.wanted(key));
        on('mino:cart:received', (response) => this.page?.show(response));
        on('mino:cart:elsewhere', () => void this.follow());
        on('mino:coupon:updated', () => {
            this.page?.showTotal();
        });
        on('mino:qty:change', ({ key, value }) => this.want(key, value));
        root.addEventListener('click', ({ target }) => {
            if (target instanceof Element) {
                this.click(target);
            }
        });
    }

    public async start(root: HTMLElement): Promise<void> {
        this.catchUp(root);
        const shown = this.page?.body.dataset.minoCartHash;
        if (shown !== undefined && shown !== cartHash()) {
            await this.follow();
        }
    }

    private catchUp(root: HTMLElement): void {
        for (const row of root.querySelectorAll<HTMLElement>(ROW_SELECTOR)) {
            const typed = typedQuantity(row);
            if (typed !== confirmedQuantity(row)) {
                this.want(row.dataset.minoCartRow ?? null, typed);
            }
        }
    }

    private async follow(): Promise<void> {
        const skeletons = [
            coverCart(CartAction.Get),
            ...(cartCount() > 0
                ? [Skeleton.start({ marks: () => this.emptyParts() })]
                : []),
        ];
        await refreshCart().catch(() => undefined);
        await Promise.all(skeletons.map((skeleton) => skeleton.end()));
    }

    private emptyParts(): Iterable<Element> {
        return this.page?.body.querySelectorAll(EMPTY_SELECTOR) ?? [];
    }

    private cover(key: string): Skeleton {
        return coverCart(
            this.page?.row(key)?.hasAttribute(PACKAGE_ATTRIBUTE)
                ? CartAction.BundleUpdate
                : CartAction.Update,
            key,
        );
    }

    private want(key: string | null, value: number): void {
        const row = key === null ? null : this.page?.row(key);
        if (!key || !row) {
            return;
        }
        this.changes.want(key, allowedQuantity(value));
        this.page?.showRow(row);
    }

    private async sendQuantity(key: string, quantity: number): Promise<void> {
        const row = this.page?.row(key);
        if (!row || confirmedQuantity(row) === quantity) {
            return;
        }

        const isPackage = row.hasAttribute(PACKAGE_ATTRIBUTE);
        const item = readAnalyticsItem(row);
        const before = confirmedQuantity(row);
        const response = await ajax<CartResponse>(
            isPackage ? CartAction.BundleUpdate : CartAction.Update,
            isPackage
                ? { bundle_token: key, quantity }
                : { cart_item_key: key, quantity },
        );
        applyCartResponse(response, { updateCartPage: true });
        const current = this.page?.row(key);
        reportChange(
            item,
            isPackage,
            (current ? confirmedQuantity(current) : 0) - before,
        );
    }

    private settle(key: string, isRefused: boolean): void {
        const row = this.page?.row(key);
        if (row) {
            this.page?.showRow(row);
        }
        if (!isRefused) {
            announceTotals(window.MinoData.i18n.cartUpdated);
        }
    }

    private click(target: Element): void {
        const remove = target.closest(
            `${REMOVE_SELECTOR}, ${PACKAGE_REMOVE_SELECTOR}`,
        );
        const row = remove ? this.page?.rowOf(remove) : null;
        if (row) {
            void this.remove(row);
        } else if (target.closest(RESTORE_SELECTOR) && this.page?.removed) {
            void this.restore(this.page.removed);
        }
    }

    private async remove(row: HTMLElement): Promise<void> {
        const page = this.page;
        const key = row.dataset.minoCartRow ?? '';
        if (!page || row.getAttribute('aria-busy') === 'true') {
            return;
        }

        const releasePress = holdPress();
        this.changes.stop(key);
        row.setAttribute('aria-busy', 'true');
        try {
            const response = await this.sendRemoval(row, key);
            const item = readAnalyticsItem(row);
            const isPackage = row.hasAttribute(PACKAGE_ATTRIBUTE);
            const quantity = confirmedQuantity(row);
            const hadFocus =
                row.contains(document.activeElement) ||
                document.activeElement === document.body;
            const removed = removedRowOf(row);
            const isLast = response.cartCount === 0;
            page.removed = isLast ? null : removed;
            applyCartResponse(
                {
                    ...response,
                    toast:
                        isLast && response.toast
                            ? {
                                  ...response.toast,
                                  photo: row.querySelector('img')?.currentSrc,
                                  undoKeys: removed.keys,
                              }
                            : null,
                },
                { updateCartPage: true },
            );
            reportChange(item, isPackage, -quantity);
            if (response.toast && !isLast) {
                announce(
                    removed.name +
                        PRODUCT_NAME_SEPARATOR +
                        response.toast.message,
                );
            }
            if (hadFocus && !isLast) {
                page.body
                    .querySelector<HTMLElement>(RESTORE_SELECTOR)
                    ?.focus({ preventScroll: true });
            }
        } catch (error) {
            page.showRow(row);
            emitCartErrorToast(error);
        } finally {
            row.removeAttribute('aria-busy');
            releasePress();
        }
    }

    private sendRemoval(row: HTMLElement, key: string): Promise<CartResponse> {
        return row.hasAttribute(PACKAGE_ATTRIBUTE)
            ? ajax<CartResponse>(CartAction.BundleRemove, { bundle_token: key })
            : ajax<CartResponse>(CartAction.Remove, { cart_item_key: key });
    }

    private async restore(removed: RemovedRow): Promise<void> {
        const page = this.page;
        const undo = page?.row('undo');
        if (!page || !undo || undo.getAttribute('aria-busy') === 'true') {
            return;
        }

        const releasePress = holdPress();
        undo.setAttribute('aria-busy', 'true');
        try {
            const response = await ajax<CartResponse>(CartAction.Restore, {
                before_key: removed.beforeKey,
                cart_item_keys: removed.keys,
            });
            page.removed = null;
            applyCartResponse(
                { ...response, toast: null },
                { updateCartPage: true },
            );
            const row = page.body.querySelector<HTMLElement>(
                `[data-mino-cart-keys~="${CSS.escape(removed.keys[0] ?? '')}"]`,
            );
            if (row) {
                reportChange(
                    readAnalyticsItem(row),
                    row.hasAttribute(PACKAGE_ATTRIBUTE),
                    removed.quantity,
                );
            }
            row?.querySelector<HTMLElement>(
                `${REMOVE_SELECTOR}, ${PACKAGE_REMOVE_SELECTOR}`,
            )?.focus({ preventScroll: true });
            announceTotals(window.MinoData.i18n.cartUpdated);
        } catch (error) {
            emitCartErrorToast(error);
        } finally {
            undo.removeAttribute('aria-busy');
            releasePress();
        }
    }
}

export function init(root: HTMLElement): Promise<void> {
    return new CartActions(root).start(root);
}
