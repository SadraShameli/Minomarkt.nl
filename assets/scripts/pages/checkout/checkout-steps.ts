import { ActiveMarker } from '~/scripts/components/active-marker';

const MARKER_CLASSES = {
    marked: 'mino-checkout-steps--marked',
    marker: 'mino-checkout-steps__marker',
    moving: 'mino-checkout-steps__marker--moving',
};
const DONE_CLASS = 'mino-checkout-steps__step--done';
const STEP = '[data-mino-checkout-step]';
const DONE_TEXT = '[data-mino-checkout-step-done]';
const READING_LINE = 0.35;
const PAGE_END = 2;
const LONGEST_LANDING = 1500;
const LANDING_MARGIN = 4;
const OWN_MOVES = ['keydown', 'touchmove', 'wheel'] as const;

const REQUIRED_FIELDS: Readonly<Record<string, string>> = {
    details: '#billing_first_name, #billing_phone',
    payment: '#mino_pickup_ack',
    pickup: '[data-mino-slot-time]:not(:disabled)',
};

type Field = HTMLInputElement | HTMLSelectElement;

interface Step {
    fields: string;
    link: HTMLElement;
    part: HTMLElement;
}

function isFilled(field: Field): boolean {
    const isAnswered =
        field instanceof HTMLInputElement && field.type === 'checkbox'
            ? field.checked
            : field.value.trim() !== '';

    return isAnswered && field.getAttribute('aria-invalid') !== 'true';
}

function stepOf(link: HTMLElement): Step[] {
    const name = link.dataset.minoCheckoutStep ?? '';
    const part = document.getElementById(`mino-checkout-${name}`);
    const fields = REQUIRED_FIELDS[name];

    return part && fields ? [{ fields, link, part }] : [];
}

function hasLanded({ part }: Step): boolean {
    const resting = parseFloat(getComputedStyle(part).scrollMarginTop);

    const distance = part.getBoundingClientRect().top - resting;

    return (
        Math.abs(distance) <= LANDING_MARGIN || (isAtPageEnd() && distance > 0)
    );
}

function isAtPageEnd(): boolean {
    return (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - PAGE_END
    );
}

export class CheckoutSteps {
    private readonly steps: readonly Step[];

    private readonly seen = new Set<Step>();

    private current: Step | null = null;

    private tapped: Step | null = null;

    private landing = 0;

    private marker: ActiveMarker | null = null;

    private isWaiting = false;

    public constructor(
        private readonly navigation: HTMLElement,
        private readonly form: HTMLFormElement,
    ) {
        this.steps = [
            ...navigation.querySelectorAll<HTMLElement>(STEP),
        ].flatMap(stepOf);
    }

    public watch(): void {
        const update = (): void => {
            window.setTimeout(() => this.showDone());
        };
        for (const type of ['input', 'change', 'focusout']) {
            this.form.addEventListener(type, update);
        }
        this.form.addEventListener('change', ({ target }) => {
            const step = this.steps.find(
                ({ part }) => target instanceof Node && part.contains(target),
            );
            if (step) {
                this.seen.add(step);
            }
        });
        document.addEventListener('updated_checkout', update);
        document.addEventListener('checkout_error', update);

        for (const step of this.steps) {
            step.link.addEventListener('click', () => {
                this.goTo(step);
            });
        }
        for (const move of OWN_MOVES) {
            window.addEventListener(
                move,
                () => {
                    this.tapped = null;
                },
                { passive: true },
            );
        }
        window.addEventListener('scrollend', () => this.land());
        window.addEventListener(
            'scroll',
            () => {
                if (this.landing === 0) {
                    this.tapped = null;
                }
                this.followSoon();
            },
            { passive: true },
        );
        this.follow();
    }

    private goTo(step: Step): void {
        this.tapped = step;
        window.clearTimeout(this.landing);
        this.landing = window.setTimeout(() => this.land(), LONGEST_LANDING);
        this.follow();
    }

    private land(): void {
        if (this.landing === 0) {
            return;
        }
        window.clearTimeout(this.landing);
        this.landing = 0;
        if (this.tapped && !hasLanded(this.tapped)) {
            this.tapped = null;
            this.follow();
        }
    }

    private followSoon(): void {
        if (!this.isWaiting) {
            this.isWaiting = true;
            window.requestAnimationFrame(() => {
                this.isWaiting = false;
                this.follow();
            });
        }
    }

    private stepInView(): Step | null {
        if (isAtPageEnd()) {
            return this.steps.at(-1) ?? null;
        }

        const line = window.innerHeight * READING_LINE;

        return (
            this.steps.findLast(
                ({ part }) => part.getBoundingClientRect().top <= line,
            ) ??
            this.steps[0] ??
            null
        );
    }

    private follow(): void {
        const step = this.tapped ?? this.stepInView();
        if (!step || step === this.current) {
            return;
        }

        if (this.current) {
            this.seen.add(this.current);
        }
        this.current = step;
        for (const { link } of this.steps) {
            link.removeAttribute('aria-current');
        }
        step.link.setAttribute('aria-current', 'step');
        if (this.marker) {
            this.marker.moveTo(step.link);
        } else {
            this.marker = new ActiveMarker(
                this.navigation,
                step.link,
                MARKER_CLASSES,
            );
        }
        this.showDone();
    }

    private isDone(step: Step): boolean {
        const fields = [...this.form.querySelectorAll<Field>(step.fields)];

        return (
            this.seen.has(step) && fields.length > 0 && fields.every(isFilled)
        );
    }

    private showDone(): void {
        for (const step of this.steps) {
            const isDone = this.isDone(step);
            step.link.classList.toggle(DONE_CLASS, isDone);
            const text = step.link.querySelector<HTMLElement>(DONE_TEXT);
            if (text) {
                text.hidden = !isDone;
            }
        }
    }
}
