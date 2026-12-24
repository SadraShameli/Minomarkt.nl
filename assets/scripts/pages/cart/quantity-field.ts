enum QuantityLimit {
    Least = 1,
    Most = 99,
}

const INPUT_SELECTOR = '[data-mino-qty-input]';
const DECREASE_SELECTOR = '[data-mino-qty-decrease]';
const INCREASE_SELECTOR = '[data-mino-qty-increase]';

export function allowedQuantity(value: number): number {
    return Math.min(
        QuantityLimit.Most,
        Math.max(QuantityLimit.Least, Math.trunc(value)),
    );
}

export function confirmedQuantity(row: Element): number {
    const input = row.querySelector<HTMLInputElement>(INPUT_SELECTOR);

    return Number.parseInt(input?.defaultValue ?? '', 10) || 0;
}

export function typedQuantity(row: Element): number {
    const input = row.querySelector<HTMLInputElement>(INPUT_SELECTOR);

    return Number.parseInt(input?.value ?? '', 10) || confirmedQuantity(row);
}

function switchButton(row: Element, selector: string, disabled: boolean): void {
    const button = row.querySelector<HTMLButtonElement>(selector);
    if (!button || button.disabled === disabled) {
        return;
    }
    const other =
        selector === DECREASE_SELECTOR ? INCREASE_SELECTOR : DECREASE_SELECTOR;
    if (disabled && document.activeElement === button) {
        row.querySelector<HTMLButtonElement>(other)?.focus({
            preventScroll: true,
        });
    }
    button.disabled = disabled;
}

export function showQuantity(row: Element, quantity: number): void {
    const input = row.querySelector<HTMLInputElement>(INPUT_SELECTOR);
    if (!input) {
        return;
    }
    input.value = String(quantity);
    switchButton(
        row,
        INCREASE_SELECTOR,
        quantity >= Number(QuantityLimit.Most),
    );
    switchButton(
        row,
        DECREASE_SELECTOR,
        quantity <= Number(QuantityLimit.Least),
    );
}
