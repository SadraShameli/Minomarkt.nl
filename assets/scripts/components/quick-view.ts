import { Modal } from 'bootstrap';

import type { CartItem, CartResponse } from '~/scripts/types';

import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emitCartErrorToast,
    emit,
    readAnalyticsItem,
    on,
    withLoading,
} from '~/scripts/utils';

const TRIGGER_SELECTOR = '[data-mino-quick-view]';
const BODY_SELECTOR = '[data-mino-quick-view-body]';
const FORM_SELECTOR = '[data-mino-quick-view-form]';
const TRASH_SELECTOR = '[data-mino-cart-trash]';
const SUBMIT_SELECTOR = 'button[name="add-to-cart"]';
const OPTION_INPUT_SELECTOR = '[data-mino-option-input]';
const MODAL_ID = 'mino-quick-view';

const productIdOf = (trigger: HTMLElement): number =>
    Number(trigger.dataset.minoQuickView);
const originalBtnText = new WeakMap<HTMLElement, string>();

export class QuickView {
    private readonly modal: Modal;
    private origin: HTMLElement | null = null;
    private originIndex = 0;
    private currentProductId = 0;
    private selectionRevision = 0;

    constructor(
        private readonly modalEl: HTMLElement,
        private readonly body: HTMLElement,
    ) {
        this.modal = Modal.getOrCreateInstance(modalEl);
        modalEl.addEventListener('hidden.bs.modal', () => this.restoreFocus());
        modalEl.addEventListener(
            'submit',
            (event) => void this.submit(event),
            true,
        );
        modalEl.addEventListener('click', (event) => void this.remove(event));
        modalEl.addEventListener('change', (event) => {
            if (
                event.target instanceof HTMLElement &&
                event.target.matches(OPTION_INPUT_SELECTOR)
            ) {
                ++this.selectionRevision;
                this.clearCartItem(this.getForm());
            }
        });
        on('mino:cart:updated', () => this.clearCartItem(this.getForm()));

        const viewport = window.visualViewport;
        if (viewport) {
            const updateViewport = (): void => this.updateViewport(viewport);
            viewport.addEventListener('resize', updateViewport);
            viewport.addEventListener('scroll', updateViewport);
            updateViewport();
        }
    }

    async open(productId: number, trigger: HTMLElement): Promise<void> {
        if (
            this.currentProductId === productId &&
            this.getCartItemKey(this.getForm()) !== ''
        ) {
            BuyModalContent.cancelPendingOpen();
            this.present(productId, trigger);
            return;
        }

        await BuyModalContent.product.open(
            productId,
            trigger,
            this.body,
            () => {
                ++this.selectionRevision;
                this.present(productId, trigger);
            },
        );
    }

    private present(productId: number, trigger: HTMLElement): void {
        this.currentProductId = productId;
        this.origin = trigger;
        this.originIndex = Array.from(
            document.querySelectorAll<HTMLElement>(TRIGGER_SELECTOR),
        ).indexOf(trigger);
        const form = this.getForm();
        this.restoreSubmitText(form);
        this.modal.show(trigger);
        this.emitViewed(productId, form);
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

    private updateViewport(viewport: VisualViewport): void {
        this.modalEl.style.setProperty(
            '--mino-quick-view-viewport-height',
            `${viewport.height}px`,
        );
        this.modalEl.style.setProperty(
            '--mino-quick-view-viewport-top',
            `${viewport.offsetTop}px`,
        );
    }

    private focus(element: HTMLElement | null): boolean {
        if (
            !element?.isConnected ||
            element.matches(':disabled') ||
            element.closest('[hidden], [inert]') ||
            element.getClientRects().length === 0 ||
            window.getComputedStyle(element).visibility === 'hidden'
        ) {
            return false;
        }
        BuyModalContent.product.restoreFocus(element);
        return document.activeElement === element;
    }

    private restoreFocus(): void {
        const origin = this.origin;
        this.origin = null;
        if (this.focus(origin)) {
            return;
        }

        const triggers = Array.from(
            document.querySelectorAll<HTMLElement>(TRIGGER_SELECTOR),
        );
        const replacement = triggers.find(
            (trigger) =>
                trigger.dataset.minoQuickView === String(this.currentProductId),
        );
        if (this.focus(replacement ?? null)) {
            return;
        }
        const nearby =
            triggers[
                Math.max(0, Math.min(this.originIndex, triggers.length - 1))
            ];
        if (this.focus(nearby ?? null)) {
            return;
        }
        if (triggers.some((trigger) => this.focus(trigger))) {
            return;
        }

        const fallback =
            document.querySelector<HTMLElement>('main, [role="main"]') ??
            document.body;
        const needsTabIndex = !fallback.hasAttribute('tabindex');
        if (needsTabIndex) {
            fallback.tabIndex = -1;
            fallback.addEventListener(
                'blur',
                () => fallback.removeAttribute('tabindex'),
                { once: true },
            );
        }
        if (!this.focus(fallback) && needsTabIndex) {
            fallback.removeAttribute('tabindex');
        }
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
        const submitBtn =
            form?.querySelector<HTMLButtonElement>(SUBMIT_SELECTOR);
        const text = submitBtn ? originalBtnText.get(submitBtn) : undefined;
        if (submitBtn && text !== undefined) {
            submitBtn.textContent = text;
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
        if (productId <= 0) return;

        const formData = new FormData(form);
        const selectionRevision = this.selectionRevision;
        const quantity = Number.parseFloat(
            String(formData.get('quantity') ?? '1'),
        );
        await withLoading(submitBtn ?? form, async () => {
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
                if (submitBtn) {
                    if (!originalBtnText.has(submitBtn)) {
                        originalBtnText.set(
                            submitBtn,
                            submitBtn.textContent?.trim() ?? '',
                        );
                    }
                    submitBtn.textContent = 'Toegevoegd in winkelmandje';
                }
                if (
                    cartItem &&
                    this.body.contains(form) &&
                    selectionRevision === this.selectionRevision
                ) {
                    this.setCartItem(form, cartItem);
                }
                BuyModalContent.product.forget(productId);
                if (this.body.contains(form)) {
                    this.modal.hide();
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

    private async remove(event: Event): Promise<void> {
        const target = event.target;
        const trashBtn =
            target instanceof Element
                ? target.closest<HTMLButtonElement>(TRASH_SELECTOR)
                : null;
        const form = trashBtn?.closest<HTMLFormElement>(FORM_SELECTOR) ?? null;
        const itemKey = this.getCartItemKey(form);
        if (!form || !trashBtn || trashBtn.hidden || itemKey === '') return;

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
                    this.focus(submitBtn);
                }
            } catch (error) {
                emitCartErrorToast(error);
            }
        });
    }
}

function init(): void {
    const modalEl = document.getElementById(MODAL_ID);
    const body = modalEl?.querySelector<HTMLElement>(BODY_SELECTOR);
    if (!modalEl || !body) return;

    const quickView = new QuickView(modalEl, body);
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
