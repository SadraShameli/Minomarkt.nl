import { emit } from '~/scripts/utils';

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

function setValue(input: HTMLInputElement, raw: number): void {
    const min = Number.parseFloat(input.min || '1');
    const max = Number.parseFloat(input.max || '99');
    const step = Number.parseFloat(input.step || '1');
    const decimals =
        step < 1 ? (step.toString().split('.')[1]?.length ?? 0) : 0;
    input.value = clamp(raw, min, max).toFixed(decimals);
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>(
        '[data-mino-qty-decrease], [data-mino-qty-increase]',
    );
    if (!btn) {
        return;
    }

    const stepper = btn.closest<HTMLElement>('[data-mino-qty-stepper]');
    const input = stepper?.querySelector<HTMLInputElement>(
        '[data-mino-qty-input]',
    );
    if (!stepper || !input) {
        return;
    }

    const step = Number.parseFloat(input.step || '1');
    const delta = btn.hasAttribute('data-mino-qty-decrease') ? -step : step;
    setValue(input, Number.parseFloat(input.value || '0') + delta);
});

document.addEventListener('change', (event) => {
    const input = (
        event.target as HTMLElement | null
    )?.closest<HTMLInputElement>('[data-mino-qty-input]');
    if (!input) {
        return;
    }

    const stepper = input.closest<HTMLElement>('[data-mino-qty-stepper]');
    const value = Number.parseFloat(input.value);

    if (!Number.isFinite(value)) {
        setValue(input, Number.parseFloat(input.min || '1'));
        return;
    }

    emit('mino:qty:change', {
        value,
        key: stepper?.dataset.minoQtyKey ?? null,
        productId: stepper?.dataset.minoQtyProduct
            ? Number.parseInt(stepper.dataset.minoQtyProduct, 10)
            : null,
    });
});
