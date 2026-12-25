import type { CartResponse, MinoAnalyticsItem } from '~/scripts/types';

import { announceTotals } from '~/scripts/components/cart-status';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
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
import { glideRow } from './glide-row';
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
const ANY_REMOVE_SELECTOR = `${REMOVE_SELECTOR}, ${PACKAGE_REMOVE_SELECTOR}`;
const PACKAGE_ATTRIBUTE = 'data-mino-cart-package';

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

    private answers = 0;

    private shownAnswer = 0;

    private readonly changes = new QuantityChanges({
        cover: (key) => this.cover(key),
        refuse: emitCartErrorToast,
        send: (key, quantity) => this.sendQuantity(key, quantity),
        settle: (key, isRefused) => this.settle(key, isRefused),
    });

    public constructor(root: HTMLElement) {
        this.page = CartPage.find(root, (key) => this.changes.wanted(key));
        on('mino:cart:received', (response) => this.receive(response));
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

    private receive(response: CartResponse): void {
        this.shownAnswer = ++this.answers;
        const { addedItemKey, replacedItemKey } = response;
        const row = replacedItemKey ? this.page?.row(replacedItemKey) : null;
        if (!row || !replacedItemKey || !addedItemKey) {
            this.page?.show(response);

            return;
        }

        const before = confirmedQuantity(row);
        const isPackage = row.hasAttribute(PACKAGE_ATTRIBUTE);
        const merged =
            addedItemKey === replacedItemKey
                ? null
                : this.page?.row(addedItemKey);
        const already = merged ? confirmedQuantity(merged) : 0;
        this.page?.rename(replacedItemKey, addedItemKey);
        this.page?.show(response);
        const changed = this.page?.row(addedItemKey);
        if (changed) {
            reportChange(
                readAnalyticsItem(changed),
                isPackage,
                confirmedQuantity(changed) - already - before,
            );
        }
        announceTotals(window.MinoData.i18n.cartUpdated);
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
            Skeleton.start({ contents: this.page ? [this.page.body] : [] }),
        ];
        await refreshCart().catch(() => undefined);
        await Promise.all(skeletons.map((skeleton) => skeleton.end()));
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
        const remove = target.closest(ANY_REMOVE_SELECTOR);
        const row = remove ? this.page?.rowOf(remove) : null;
        if (row) {
            void this.remove(row);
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
            const answer = ++this.answers;
            const item = readAnalyticsItem(row);
            const isPackage = row.hasAttribute(PACKAGE_ATTRIBUTE);
            const hadFocus =
                row.contains(document.activeElement) ||
                document.activeElement === document.body;
            const removed = removedRowOf(row);
            const nearby = row.nextElementSibling ?? row.previousElementSibling;
            if (nearby) {
                await glideRow(row, false);
            }
            if (answer > this.shownAnswer) {
                applyCartResponse(
                    { ...response, toast: null },
                    { updateCartPage: true },
                );
                this.shownAnswer = answer;
            }
            reportChange(item, isPackage, -removed.quantity);
            if (response.toast) {
                emit('mino:toast', {
                    ...response.toast,
                    photo: row.querySelector('img')?.currentSrc,
                    undo: () => void this.restore(removed),
                    undoKeys: removed.keys,
                });
            }
            if (hadFocus) {
                nearby
                    ?.querySelector<HTMLElement>(ANY_REMOVE_SELECTOR)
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
        if (!page) {
            return;
        }

        const releasePress = holdPress();
        try {
            const response = await ajax<CartResponse>(CartAction.Restore, {
                before_key: removed.beforeKey,
                cart_item_keys: removed.keys,
            });
            const [key = ''] = removed.keys;
            const isBack = page.rowWith(key) !== null;
            const wasEmpty = page.isEmpty;
            applyCartResponse(
                { ...response, toast: null },
                { updateCartPage: true },
            );
            const row = page.rowWith(key);
            if (row) {
                reportChange(
                    readAnalyticsItem(row),
                    row.hasAttribute(PACKAGE_ATTRIBUTE),
                    removed.quantity,
                );
                row.querySelector<HTMLElement>(ANY_REMOVE_SELECTOR)?.focus({
                    preventScroll: true,
                });
                if (!isBack && !wasEmpty) {
                    await glideRow(row, true);
                }
            }
            announceTotals(window.MinoData.i18n.cartUpdated);
        } catch (error) {
            emitCartErrorToast(error);
        } finally {
            releasePress();
        }
    }
}

export function init(root: HTMLElement): Promise<void> {
    return new CartActions(root).start(root);
}
