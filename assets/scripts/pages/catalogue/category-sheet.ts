import { Easing, play } from '~/scripts/motion';
import { MOTION_QUERY, ScrollLock } from '~/scripts/utils';

enum SheetSelector {
    Dialog = '[data-mino-catalogue-sheet]',
    Open = '[data-mino-catalogue-sheet-open]',
    Close = '[data-mino-catalogue-sheet-close]',
    Rows = '[data-mino-side-list]',
    Row = '[data-mino-side-list] > li',
    Active = '[aria-current]',
}

const ROW_TIME = { duration: 420, easing: Easing.Soft } as const;
const FIRST_ROW = 60;
const NEXT_ROW = 22;
const CHOICE_SHOWN = 260;

export class CategorySheet {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly lock: ScrollLock;

    private constructor(private readonly dialog: HTMLDialogElement) {
        this.lock = new ScrollLock(dialog);
        document.addEventListener('click', ({ target }) => {
            if (
                target instanceof Element &&
                target.closest(SheetSelector.Open)
            ) {
                this.open();
            }
        });
        dialog.addEventListener('click', ({ target }) => {
            if (
                target === dialog ||
                (target instanceof Element &&
                    target.closest(SheetSelector.Close))
            ) {
                dialog.close();
            }
        });
        dialog.addEventListener('close', () => this.lock.release());
    }

    public static mount(): CategorySheet | null {
        const dialog = document.querySelector<HTMLDialogElement>(
            SheetSelector.Dialog,
        );

        return dialog ? new CategorySheet(dialog) : null;
    }

    public contains(element: Element): boolean {
        return this.dialog.contains(element);
    }

    public closeAfterChoice(): void {
        window.setTimeout(
            () => this.dialog.close(),
            this.motion.matches ? CHOICE_SHOWN : 0,
        );
    }

    private open(): void {
        this.dialog.showModal();
        this.lock.lock();
        this.showActive();
        if (this.motion.matches) {
            this.dialog
                .querySelectorAll(SheetSelector.Row)
                .forEach((row, order) => {
                    play(row, [{ opacity: 0, transform: 'translateY(24px)' }], {
                        ...ROW_TIME,
                        delay: FIRST_ROW + order * NEXT_ROW,
                    });
                });
        }
    }

    private showActive(): void {
        const rows = this.dialog.querySelector<HTMLElement>(SheetSelector.Rows);
        const active = rows?.querySelector<HTMLElement>(SheetSelector.Active);
        const view = rows?.parentElement;
        if (active && view) {
            view.scrollTop =
                active.offsetTop -
                (view.clientHeight - active.offsetHeight) / 2;
        }
    }
}
