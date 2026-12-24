import type { CartItem, CartResponse } from '~/scripts/types';

import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import { OrderWindow } from '~/scripts/components/order-window';
import {
    firstInvalidGroup,
    optionCosts,
    showInvalidGroup,
} from '~/scripts/components/product-options';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emitCartErrorToast,
    emit,
    holdPress,
    isBusy,
    readAnalyticsItem,
    on,
    withLoading,
    ORDERING,
    Outcome,
} from '~/scripts/utils';

const TRIGGER_SELECTOR = '[data-mino-quick-view]';
const FORM_SELECTOR = '[data-mino-quick-view-form]';
const TRASH_SELECTOR = '[data-mino-cart-trash]';
const SUBMIT_SELECTOR = 'button[name="add-to-cart"]';
const OPTION_INPUT_SELECTOR = '[data-mino-option-input]';
const LABEL_SELECTOR = '[data-mino-window-label]';
const WINDOW_ID = 'mino-quick-view';

const productIdOf = (trigger: HTMLElement): number =>
    Number(trigger.dataset.minoQuickView);
const originalLabels = new WeakMap<HTMLElement, string>();

class QuickView {
    private readonly body: HTMLElement;
    private currentProductId = 0;
    private selectionRevision = 0;

    constructor(private readonly orderWindow: OrderWindow) {
        const { body, element } = orderWindow;
        this.body = body;
        element.addEventListener(
            'submit',
            (event) => void this.submit(event),
            true,
        );
        element.addEventListener('click', (event) => void this.remove(event));
        element.addEventListener('change', (event) => {
            if (
                event.target instanceof HTMLElement &&
                event.target.matches(OPTION_INPUT_SELECTOR)
            ) {
                ++this.selectionRevision;
                this.clearCartItem(this.getForm());
            }
        });
        on('mino:cart:updated', () => this.clearCartItem(this.getForm()));
        on('mino:product-options:change', () => this.updateTotal());
        on('mino:qty:change', () => this.updateTotal());
    }

    async open(productId: number, trigger: HTMLElement): Promise<void> {
        holdPress()();
        if (
            this.currentProductId === productId &&
            this.getCartItemKey(this.getForm()) !== ''
        ) {
            BuyModalContent.cancelPendingOpen();
            this.present(productId, trigger);
            this.orderWindow.show(trigger);
            return;
        }

        await this.orderWindow.open(productId, trigger, () => {
            ++this.selectionRevision;
            this.present(productId, trigger);
        });
    }

    private present(productId: number, trigger: HTMLElement): void {
        this.currentProductId = productId;
        const form = this.getForm();
        this.restoreSubmitText(form);
        this.selectSize(form, trigger.dataset.minoQuickViewSize);
        this.updateTotal();
        this.emitViewed(productId, form);
    }

    private selectSize(form: HTMLFormElement | null, size = ''): void {
        const input = Array.from(
            form?.querySelectorAll<HTMLInputElement>(OPTION_INPUT_SELECTOR) ??
                [],
        ).find(({ type, value }) => type === 'radio' && value === size);
        if (input && !input.checked) {
            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    private updateTotal(): void {
        const form = this.getForm();
        if (form) {
            this.orderWindow.showTotal(
                Number(form.dataset.minoItemPrice) + optionCosts(form),
            );
        }
    }

    private emitViewed(productId: number, form: HTMLFormElement | null): void {
        const price = form?.dataset.minoItemPrice ?? '';
        const unitPrice = Number(price);
        if (
            !form?.dataset.minoItemName ||
            price === '' ||
            !Number.isFinite(unitPrice)
        ) {
            return;
        }

        emit('mino:product:viewed', {
            productId,
            name: form.dataset.minoItemName,
            unitPrice,
        });
    }

    private getForm(): HTMLFormElement | null {
        return this.body.querySelector<HTMLFormElement>(FORM_SELECTOR);
    }

    private getCartItemKey(form: HTMLFormElement | null): string {
        return (
            form?.querySelector<HTMLButtonElement>(TRASH_SELECTOR)?.dataset
                .minoCartItemKey ?? ''
        );
    }

    private setCartItem(form: HTMLFormElement, item: CartItem): void {
        const trashBtn = form.querySelector<HTMLButtonElement>(TRASH_SELECTOR);
        if (trashBtn && item.key !== '') {
            trashBtn.dataset.minoCartItemKey = item.key;
            trashBtn.dataset.minoAnalyticsItem = JSON.stringify({
                item_id: String(item.productId),
                item_name: item.name ?? '',
                price: item.unitPrice,
                quantity: Math.trunc(item.qty ?? 1),
            });
            trashBtn.hidden = false;
        }
    }

    private clearCartItem(form: HTMLFormElement | null): void {
        const trashBtn = form?.querySelector<HTMLButtonElement>(TRASH_SELECTOR);
        if (trashBtn) {
            delete trashBtn.dataset.minoCartItemKey;
            delete trashBtn.dataset.minoAnalyticsItem;
            trashBtn.hidden = true;
        }
        this.restoreSubmitText(form);
    }

    private restoreSubmitText(form: HTMLFormElement | null): void {
        const label = form?.querySelector<HTMLElement>(LABEL_SELECTOR);
        const text = label ? originalLabels.get(label) : undefined;
        if (label && text !== undefined) {
            label.textContent = text;
        }
    }

    private confirmSubmitText(form: HTMLFormElement): void {
        const label = form.querySelector<HTMLElement>(LABEL_SELECTOR);
        if (label) {
            if (!originalLabels.has(label)) {
                originalLabels.set(label, label.textContent ?? '');
            }
            label.textContent = window.MinoData.i18n.cartAdded;
        }
    }

    private collectOptions(formData: FormData): Record<string, string> {
        const byGroup: Record<string, string[]> = {};
        for (const [key, value] of formData.entries()) {
            const match = /^mino_options\[([^\]]+)\](\[\])?$/.exec(key);
            const groupKey = match?.[1];
            if (groupKey === undefined) continue;
            const values = byGroup[groupKey] ?? [];
            values.push(String(value));
            byGroup[groupKey] = values;
        }
        const flat: Record<string, string> = {};
        for (const [groupKey, values] of Object.entries(byGroup)) {
            values.forEach((value, index) => {
                flat[`mino_options[${groupKey}][${index}]`] = value;
            });
        }
        return flat;
    }

    private async submit(event: Event): Promise<void> {
        const form = event.target;
        if (
            !(form instanceof HTMLFormElement) ||
            !form.matches(FORM_SELECTOR)
        ) {
            return;
        }
        event.stopPropagation();
        event.preventDefault();

        const submitBtn =
            form.querySelector<HTMLButtonElement>(SUBMIT_SELECTOR);
        const productId = Number.parseInt(submitBtn?.value ?? '0', 10);
        if (
            productId <= 0 ||
            this.orderWindow.isClosing ||
            isBusy(submitBtn ?? form)
        )
            return;

        const invalidGroup = firstInvalidGroup(form);
        if (invalidGroup) {
            showInvalidGroup(invalidGroup);
            return;
        }

        const formData = new FormData(form);
        const selectionRevision = this.selectionRevision;
        const quantity = Number.parseFloat(
            String(formData.get('quantity') ?? '1'),
        );
        await withLoading(
            submitBtn ?? form,
            async () => {
                try {
                    const response = await ajax<CartResponse>(
                        CartAction.Add,
                        {
                            product_id: productId,
                            quantity,
                            ...this.collectOptions(formData),
                        },
                        { dedupe: true },
                    );
                    applyCartResponse(response, { updateCartPage: true });

                    const cartItem = response.items.find(
                        (item) => item.key === response.addedItemKey,
                    );
                    this.confirmSubmitText(form);
                    if (
                        cartItem &&
                        this.body.contains(form) &&
                        selectionRevision === this.selectionRevision
                    ) {
                        this.setCartItem(form, cartItem);
                    }
                    BuyModalContent.product.forget(productId);
                    if (this.body.contains(form)) {
                        this.orderWindow.hide();
                    }
                    if (cartItem) {
                        emit('mino:cart:added', {
                            productId: cartItem.productId,
                            variationId: cartItem.variationId ?? 0,
                            quantity,
                            name: cartItem.name ?? '',
                            unitPrice: cartItem.unitPrice,
                        });
                    }

                    return Outcome.Done;
                } catch (error) {
                    emitCartErrorToast(error);

                    return Outcome.Failed;
                }
            },
            ORDERING,
        );
    }

    private async remove(event: Event): Promise<void> {
        const target = event.target;
        const trashBtn =
            target instanceof Element
                ? target.closest<HTMLButtonElement>(TRASH_SELECTOR)
                : null;
        const form = trashBtn?.closest<HTMLFormElement>(FORM_SELECTOR) ?? null;
        const itemKey = this.getCartItemKey(form);
        if (
            !form ||
            !trashBtn ||
            trashBtn.hidden ||
            this.orderWindow.isClosing ||
            itemKey === '' ||
            isBusy(trashBtn)
        )
            return;

        event.preventDefault();
        const submitBtn =
            form.querySelector<HTMLButtonElement>(SUBMIT_SELECTOR);
        const focusedTrash = document.activeElement === trashBtn;
        const removedItem = readAnalyticsItem(trashBtn);
        await withLoading(trashBtn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.Remove,
                    { cart_item_key: itemKey },
                    { dedupe: true },
                );
                if (removedItem !== null) {
                    emit('mino:cart:removed', { item: removedItem });
                }
                const shouldRestoreFocus =
                    document.activeElement === trashBtn ||
                    (focusedTrash && document.activeElement === document.body);
                applyCartResponse(response, { updateCartPage: true });
                this.clearCartItem(form);
                const productId = Number.parseInt(submitBtn?.value ?? '0', 10);
                if (productId > 0) BuyModalContent.product.forget(productId);
                if (shouldRestoreFocus && this.body.contains(form)) {
                    this.orderWindow.focus(submitBtn);
                }
            } catch (error) {
                emitCartErrorToast(error);
            }
        });
    }
}

function init(): void {
    const orderWindow = OrderWindow.create({
        id: WINDOW_ID,
        content: BuyModalContent.product,
        triggers: TRIGGER_SELECTOR,
        idOf: productIdOf,
    });
    if (!orderWindow) return;

    const quickView = new QuickView(orderWindow);
    BuyModalContent.product.bindIntent(TRIGGER_SELECTOR, productIdOf);
    document.addEventListener('click', (event) => {
        const target = event.target;
        const trigger =
            target instanceof Element
                ? target.closest<HTMLElement>(TRIGGER_SELECTOR)
                : null;
        if (!trigger) return;

        const productId = productIdOf(trigger);
        if (!(productId > 0)) return;

        event.preventDefault();
        void quickView.open(productId, trigger);
    });
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
