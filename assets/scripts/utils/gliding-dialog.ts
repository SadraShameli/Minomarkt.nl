import { WindowStep } from './address';
import { ScrollLock } from './scroll-lock';

export class GlidingDialog {
    private readonly lock: ScrollLock;

    private readonly step = new WindowStep(() => this.close());

    public constructor(
        private readonly dialog: HTMLDialogElement,
        closers: string,
    ) {
        this.lock = new ScrollLock(dialog);
        dialog.addEventListener('click', ({ target }) => {
            if (
                target === dialog ||
                (target instanceof Element && target.closest(closers))
            ) {
                this.close();
            }
        });
        dialog.addEventListener('cancel', (event) => {
            if (event.target === dialog && event.cancelable) {
                event.preventDefault();
                this.close();
            }
        });
        dialog.addEventListener('close', () => {
            delete dialog.dataset.minoClosing;
            this.lock.release();
            this.step.release();
        });
    }

    public open(): void {
        this.dialog.showModal();
        this.lock.lock();
        this.step.hold();
    }

    public close(): void {
        const { dialog } = this;
        if (!dialog.open || dialog.dataset.minoClosing !== undefined) {
            return;
        }

        dialog.dataset.minoClosing = '';
        this.lock.release();
        this.step.release();
        const glides = dialog
            .getAnimations()
            .filter((animation) => animation instanceof CSSTransition);
        if (glides.length === 0) {
            dialog.close();

            return;
        }

        void Promise.allSettled(glides.map(({ finished }) => finished)).then(
            () => dialog.close(),
        );
    }
}
