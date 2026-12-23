import { ActiveMarker } from '~/scripts/components/active-marker';

const MARKER_CLASSES = {
    marked: 'mino-checkout-steps--marked',
    marker: 'mino-checkout-steps__marker',
    moving: 'mino-checkout-steps__marker--moving',
};
const DONE_CLASS = 'mino-checkout-steps__step--done';
const STEP = '[data-mino-checkout-step]';
const DONE_TEXT = '[data-mino-checkout-step-done]';

const REQUIRED_FIELDS: Readonly<Record<string, string>> = {
    details: '#billing_first_name, #billing_phone',
    payment: '#mino_pickup_ack',
    pickup: '[data-mino-slot-time]:not(:disabled)',
};

type Field = HTMLInputElement | HTMLSelectElement;

function isFilled(field: Field): boolean {
    const isAnswered =
        field instanceof HTMLInputElement && field.type === 'checkbox'
            ? field.checked
            : field.value.trim() !== '';

    return isAnswered && field.getAttribute('aria-invalid') !== 'true';
}

export class CheckoutSteps {
    private readonly steps: readonly HTMLElement[];

    private marker: ActiveMarker | null = null;

    public constructor(
        private readonly navigation: HTMLElement,
        private readonly form: HTMLFormElement,
    ) {
        this.steps = [...navigation.querySelectorAll<HTMLElement>(STEP)];
    }

    public watch(): void {
        const update = (): void => {
            window.setTimeout(() => this.update());
        };
        this.update();
        for (const type of ['input', 'change', 'focusout']) {
            this.form.addEventListener(type, update);
        }
        document.addEventListener('updated_checkout', update);
        document.addEventListener('checkout_error', update);
    }

    private isDone(step: HTMLElement): boolean {
        const selector = REQUIRED_FIELDS[step.dataset.minoCheckoutStep ?? ''];
        const fields = selector
            ? [...this.form.querySelectorAll<Field>(selector)]
            : [];

        return fields.length > 0 && fields.every(isFilled);
    }

    private update(): void {
        const done = new Set(this.steps.filter((step) => this.isDone(step)));
        const current =
            this.steps.find((step) => !done.has(step)) ?? this.steps.at(-1);
        for (const step of this.steps) {
            step.classList.toggle(DONE_CLASS, done.has(step));
            step.toggleAttribute('aria-current', step === current);
            if (step === current) {
                step.setAttribute('aria-current', 'step');
            }
            const text = step.querySelector<HTMLElement>(DONE_TEXT);
            if (text) {
                text.hidden = !done.has(step);
            }
        }
        if (!current) {
            return;
        }
        if (this.marker) {
            this.marker.moveTo(current);
        } else {
            this.marker = new ActiveMarker(
                this.navigation,
                current,
                MARKER_CLASSES,
            );
        }
    }
}
