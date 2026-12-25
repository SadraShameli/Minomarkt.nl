import type { CartResponse } from '~/scripts/types';

import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import { LineChange } from '~/scripts/components/line-change';
import { OrderWindow } from '~/scripts/components/order-window';
import {
    fillChoices,
    firstInvalidGroup,
    firstLostGroup,
    noteLostChoices,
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
    on,
    withLoading,
} from '~/scripts/utils';

const TRIGGER_SELECTOR = '[data-mino-quick-view]';
const FORM_SELECTOR = '[data-mino-quick-view-form]';
const SUBMIT_SELECTOR = 'button[name="add-to-cart"]';
const OPTION_INPUT_SELECTOR = '[data-mino-option-input]';
const LABEL_SELECTOR = '[data-mino-window-label]';
const WINDOW_ID = 'mino-quick-view';

const productIdOf = (trigger: HTMLElement): number =>
    Number(trigger.dataset.minoQuickView);

class QuickView {
    private readonly body: HTMLElement;

    private change: LineChange | null = null;

    constructor(private readonly orderWindow: OrderWindow) {
        const { body, element } = orderWindow;
        this.body = body;
        element.addEventListener(
            'submit',
            (event) => void this.submit(event),
            true,
        );
        on('mino:product-options:change', () => this.updateTotal());
        on('mino:qty:change', () => this.updateTotal());
    }

    async open(productId: number, trigger: HTMLElement): Promise<void> {
        holdPress()();
        this.change = LineChange.of(trigger);
        await this.orderWindow.open(productId, trigger, () => {
            this.present(productId, trigger);
        });
    }

    private present(productId: number, trigger: HTMLElement): void {
        const form = this.getForm();
        this.selectSize(form, trigger.dataset.minoQuickViewSize);
        if (form && this.change) {
            this.fillIn(form, this.change);
        } else {
            this.emitViewed(productId, form);
        }
        this.updateTotal();
    }

    private fillIn(form: HTMLFormElement, change: LineChange): void {
        fillChoices(form, change.choicesOf('0'));
        const lost = firstLostGroup(form);
        if (lost) {
            this.orderWindow.beginAt(() => {
                showInvalidGroup(lost);
                noteLostChoices(form);
            });
        }
        this.orderWindow.setQuantity(change.quantity);
        const label = form.querySelector<HTMLElement>(LABEL_SELECTOR);
        if (label) {
            label.textContent = window.MinoData.i18n.cartSave;
        }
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

    private confirmSubmitText(form: HTMLFormElement): void {
        const label = form.querySelector<HTMLElement>(LABEL_SELECTOR);
        if (label) {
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
        const { change } = this;
        const quantity = Number.parseFloat(
            String(formData.get('quantity') ?? '1'),
        );
        await withLoading(submitBtn ?? form, async () => {
            try {
                const response = await ajax<CartResponse>(
                    change ? CartAction.Change : CartAction.Add,
                    {
                        ...(change
                            ? { cart_item_key: change.key }
                            : { product_id: productId }),
                        quantity,
                        ...this.collectOptions(formData),
                    },
                    { dedupe: true },
                );
                applyCartResponse(response, { updateCartPage: true });
                if (change) {
                    this.orderWindow.hide();

                    return;
                }

                const cartItem = response.items.find(
                    (item) => item.key === response.addedItemKey,
                );
                this.confirmSubmitText(form);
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
