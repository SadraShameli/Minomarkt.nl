const CONFIRMATION = '#mino_pickup_ack';
const REPLACED_WITHOUT_ID = '[data-mino-loyalty-summary]';

export class PaymentState {
    private isConfirmed: boolean;

    private focused: HTMLElement | null = null;

    public constructor(private readonly form: HTMLFormElement) {
        this.isConfirmed = this.confirmation?.checked ?? false;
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
    }

    private get confirmation(): HTMLInputElement | null {
        return this.form.querySelector<HTMLInputElement>(CONFIRMATION);
    }

    private restore(): void {
        const { confirmation, focused } = this;
        if (confirmation) {
            confirmation.checked = this.isConfirmed;
        }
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
