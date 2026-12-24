import { formatCurrency } from '~/scripts/components/product-options';
import { CartAction, type CartResponse } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emit,
    emitCartErrorToast,
    withLoading,
    ORDERING,
    Outcome,
} from '~/scripts/utils';

enum OrderSelector {
    Form = '[data-mino-product-order]',
    Quantity = '[data-mino-qty-input]',
    Submit = 'button[type="submit"]',
    Unit = '[data-mino-unit]',
}

export class DirectOrder {
    private readonly quantities: HTMLInputElement[];

    private readonly units = Array.from(
        document.querySelectorAll<HTMLElement>(OrderSelector.Unit),
    );

    private constructor(
        private readonly productId: number,
        forms: HTMLFormElement[],
    ) {
        this.quantities = forms.flatMap((form) =>
            Array.from(
                form.querySelectorAll<HTMLInputElement>(OrderSelector.Quantity),
            ),
        );
        for (const form of forms) {
            form.addEventListener('change', ({ target }) => {
                if (target instanceof HTMLInputElement) {
                    this.show(this.limit(target));
                }
            });
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                void this.order(form);
            });
        }
    }

    public static mount(): void {
        const forms = Array.from(
            document.querySelectorAll<HTMLFormElement>(OrderSelector.Form),
        );
        const productId = Number(forms[0]?.dataset.minoProductOrder);
        if (productId > 0) {
            new DirectOrder(productId, forms);
        }
    }

    private limit({ max, min, value }: HTMLInputElement): number {
        return Math.min(
            Number(max),
            Math.max(Number(min), Math.trunc(Number(value)) || Number(min)),
        );
    }

    private show(quantity: number): void {
        for (const input of this.quantities) {
            input.value = String(quantity);
        }
        for (const unit of this.units) {
            unit.textContent = formatCurrency(
                Number(unit.dataset.minoUnit) * quantity,
            );
        }
    }

    private async order(form: HTMLFormElement): Promise<void> {
        const input = form.querySelector<HTMLInputElement>(
            OrderSelector.Quantity,
        );
        const submit = form.querySelector<HTMLButtonElement>(
            OrderSelector.Submit,
        );
        if (!input) {
            return;
        }

        const quantity = this.limit(input);
        this.show(quantity);
        await withLoading(
            submit ?? form,
            async () => {
                try {
                    const response = await ajax<CartResponse>(
                        CartAction.Add,
                        { product_id: this.productId, quantity },
                        { dedupe: true },
                    );
                    applyCartResponse(response);
                    const added = response.items.find(
                        ({ key }) => key === response.addedItemKey,
                    );
                    if (added) {
                        emit('mino:cart:added', {
                            name: added.name ?? '',
                            productId: added.productId,
                            quantity,
                            unitPrice: added.unitPrice,
                            variationId: added.variationId ?? 0,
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
        if (document.activeElement === document.body) {
            submit?.focus({ preventScroll: true });
        }
    }
}
