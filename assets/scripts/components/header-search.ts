import { emit, LOADING_CLASS } from '~/scripts/utils';

enum HeaderSearchSelector {
    Panel = '[data-mino-search-panel]',
    Toggle = '[data-mino-search-toggle]',
    Close = '[data-mino-search-close]',
    Input = '[data-mino-search-field-input]',
}

const ESCAPE_KEY = 'Escape';
const OPEN_WAIT_LIMIT_MS = 600;
const BUSY_ATTRIBUTE = 'aria-busy';

export class HeaderSearch {
    private lastToggle: HTMLButtonElement | null = null;

    private opening = false;

    public constructor(
        private readonly panel: HTMLElement,
        private readonly toggles: readonly HTMLButtonElement[],
        private readonly input: HTMLInputElement,
    ) {
        for (const toggle of toggles) {
            toggle.addEventListener('click', () => {
                this.lastToggle = toggle;
                if (this.panel.hidden) {
                    void this.open();
                } else {
                    this.setOpen(false);
                }
            });
        }

        for (const close of panel.querySelectorAll<HTMLButtonElement>(
            HeaderSearchSelector.Close,
        )) {
            close.addEventListener('click', () => {
                this.close();
            });
        }

        document.addEventListener('keydown', (event) => {
            if (event.key === ESCAPE_KEY && !this.panel.hidden) {
                this.close();
            }
        });

        document.addEventListener('click', (event) => {
            const target = event.target;
            if (this.panel.hidden || !(target instanceof Node)) {
                return;
            }

            const clickedToggle = this.toggles.some((toggle) =>
                toggle.contains(target),
            );

            if (!clickedToggle && !this.panel.contains(target)) {
                this.setOpen(false);
            }
        });
    }

    private async open(): Promise<void> {
        if (this.opening) {
            return;
        }

        this.opening = true;
        const toggle = this.lastToggle;
        toggle?.classList.add(LOADING_CLASS);
        toggle?.setAttribute(BUSY_ATTRIBUTE, 'true');
        const pending: Promise<void>[] = [];
        emit('mino:search:opening', {
            panel: this.panel,
            waitFor: (ready) => {
                pending.push(ready);
            },
        });
        await Promise.race([
            Promise.allSettled(pending),
            new Promise((resolve) => {
                window.setTimeout(resolve, OPEN_WAIT_LIMIT_MS);
            }),
        ]);
        this.opening = false;
        toggle?.classList.remove(LOADING_CLASS);
        toggle?.removeAttribute(BUSY_ATTRIBUTE);
        this.setOpen(true);
    }

    private close(): void {
        this.setOpen(false);
        [this.lastToggle, ...this.toggles]
            .find(
                (toggle) =>
                    toggle !== null && toggle.getClientRects().length > 0,
            )
            ?.focus({ preventScroll: true });
    }

    private setOpen(open: boolean): void {
        this.panel.hidden = !open;

        for (const toggle of this.toggles) {
            toggle.setAttribute('aria-expanded', String(open));
        }

        if (open) {
            this.input.focus({ preventScroll: true });
            this.input.select();
        }
    }
}

function initHeaderSearch(): void {
    const panel = document.querySelector<HTMLElement>(
        HeaderSearchSelector.Panel,
    );
    const input = panel?.querySelector<HTMLInputElement>(
        HeaderSearchSelector.Input,
    );
    const toggles = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
            HeaderSearchSelector.Toggle,
        ),
    );

    if (!panel || !input || toggles.length === 0) {
        return;
    }

    new HeaderSearch(panel, toggles, input);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeaderSearch);
} else {
    initHeaderSearch();
}
