import { on } from '~/scripts/utils';

import {
    forgetRefusedOrder,
    rememberRefusedOrder,
    takeRefusedOrder,
} from './refused-order';

const CONFIRMATION = '#mino_pickup_ack';
const FINGERPRINT = '[data-mino-cart-fingerprint]';
const REPLACED_WITHOUT_ID = '[data-mino-loyalty-summary]';

export class PaymentState {
    private isConfirmed: boolean;

    private cart: string;

    private focused: HTMLElement | null = null;

    public constructor(private readonly form: HTMLFormElement) {
        this.cart = this.fingerprint;
        this.isConfirmed = takeRefusedOrder(this.cart);
        this.showConfirmed();
    }

    public keep(): void {
        this.form.addEventListener('change', ({ target }) => {
            if (
                target instanceof HTMLInputElement &&
                target.matches(CONFIRMATION)
            ) {
                this.isConfirmed = target.checked;
            }
        });
        document.addEventListener('pointerdown', () => {
            this.focused = null;
        });
        document.addEventListener('focusin', ({ target }) => {
            this.focused = target instanceof HTMLElement ? target : null;
        });
        document.addEventListener('updated_checkout', () => this.restore());
        on('mino:checkout:answered', ({ isRefused }) => {
            if (isRefused && this.isConfirmed) {
                rememberRefusedOrder(this.cart);
            } else {
                forgetRefusedOrder();
            }
        });
        window.addEventListener('pageshow', ({ persisted }) => {
            if (persisted) {
                this.askAgain();
            }
        });
    }

    private askAgain(): void {
        this.isConfirmed = false;
        this.showConfirmed();
    }

    private showConfirmed(): void {
        const { confirmation } = this;
        if (confirmation) {
            confirmation.checked = this.isConfirmed;
        }
    }

    private get fingerprint(): string {
        return (
            this.form.querySelector<HTMLElement>(FINGERPRINT)?.dataset
                .minoCartFingerprint ?? ''
        );
    }

    private get confirmation(): HTMLInputElement | null {
        return this.form.querySelector<HTMLInputElement>(CONFIRMATION);
    }

    private restore(): void {
        const { fingerprint, focused } = this;
        if (fingerprint !== this.cart) {
            this.cart = fingerprint;
            this.isConfirmed = false;
        }
        this.showConfirmed();
        if (
            !focused ||
            focused.isConnected ||
            document.activeElement !== document.body
        ) {
            return;
        }

        const replacement = focused.closest(REPLACED_WITHOUT_ID)
            ? this.form.querySelector<HTMLElement>(REPLACED_WITHOUT_ID)
            : document.getElementById(focused.id);
        replacement?.focus({ preventScroll: true });
    }
}
