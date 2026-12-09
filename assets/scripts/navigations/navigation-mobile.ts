import { on } from '~/scripts/utils';

enum MobileNavigationSelector {
    Dialog = '[data-mino-mobile-menu]',
    Header = '[data-mino-mobile-header]',
    PageHeader = '[data-mino-header]',
    Open = '[data-mino-menu-open]',
    Close = '[data-mino-menu-close]',
    Toggle = '[data-mino-menu-toggle]',
    Link = 'a[href]',
}

export class MobileNavigation {
    private static readonly motionDuration = 360;
    private static readonly scrollLockClass = 'overflow-hidden';
    private static readonly closingAttribute = 'data-mino-menu-closing';
    private static readonly motionEasing = 'cubic-bezier(0.33, 1, 0.68, 1)';
    private animation: Animation | null = null;
    private closing = false;
    private opener: HTMLButtonElement | null = null;
    private bodyWasLocked = false;
    private readonly pageHeader = document.querySelector<HTMLElement>(
        MobileNavigationSelector.PageHeader,
    );
    private readonly reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
    );
    private readonly openers = document.querySelectorAll<HTMLButtonElement>(
        MobileNavigationSelector.Open,
    );

    private readonly toggles = document.querySelectorAll<HTMLButtonElement>(
        MobileNavigationSelector.Toggle,
    );

    public constructor(private readonly dialog: HTMLDialogElement) {
        dialog.style.setProperty(
            '--mobile-menu-motion-duration',
            `${MobileNavigation.motionDuration}ms`,
        );
        for (const opener of this.openers) {
            opener.addEventListener('click', () => this.open(opener));
        }
        dialog
            .querySelector<HTMLButtonElement>(MobileNavigationSelector.Close)
            ?.addEventListener('click', () => this.close());
        dialog.addEventListener('cancel', (event) => {
            event.preventDefault();
            this.close();
        });
        dialog.addEventListener('close', () => this.restore());
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) {
                const bounds = dialog.getBoundingClientRect();
                if (
                    event.clientY > bounds.bottom ||
                    event.clientY < bounds.top ||
                    event.clientX < bounds.left ||
                    event.clientX > bounds.right
                ) {
                    this.close();
                    return;
                }
            }
            if (
                event.target instanceof Element &&
                event.target.closest(MobileNavigationSelector.Link)
            ) {
                this.close(false);
            }
        });
        on('mino:search:opening', ({ waitFor }) => {
            if (dialog.open) {
                waitFor(this.closeAndWait());
            }
        });
        window.addEventListener('resize', () => {
            if (dialog.open) {
                if (!this.opener?.getClientRects().length) {
                    this.close(false);
                } else {
                    this.position();
                }
            }
        });
    }

    private open(opener: HTMLButtonElement): void {
        if (this.dialog.open || this.closing) {
            return;
        }
        this.opener = opener;
        this.bodyWasLocked = document.body.classList.contains(
            MobileNavigation.scrollLockClass,
        );
        document.body.classList.add(MobileNavigation.scrollLockClass);
        this.position();
        this.dialog.showModal();
        this.setExpanded(true);
        if (!this.reducedMotion.matches) {
            this.fade(0, 1);
        }
    }

    private closeAndWait(): Promise<void> {
        return new Promise((resolve) => {
            this.dialog.addEventListener('close', () => resolve(), {
                once: true,
            });
            this.close();
        });
    }

    private close(animate = true): void {
        if (
            !this.dialog.open ||
            (this.closing && animate && !this.reducedMotion.matches)
        ) {
            return;
        }
        this.closing = true;
        this.dialog.setAttribute(MobileNavigation.closingAttribute, '');
        this.setExpanded(false);
        if (!animate || this.reducedMotion.matches) {
            this.animation?.cancel();
            this.dialog.close();
            return;
        }
        const animation = this.fade(
            Number(getComputedStyle(this.dialog).opacity),
            0,
        );
        animation.onfinish = () => {
            if (this.animation === animation) {
                this.dialog.close();
            }
        };
    }

    private position(): void {
        const top = Math.max(
            0,
            this.pageHeader?.getBoundingClientRect().top ?? 0,
        );
        this.dialog.style.setProperty('--mobile-menu-top', `${top}px`);
    }

    private fade(from: number, to: number): Animation {
        this.animation?.cancel();
        this.animation = this.dialog.animate(
            { opacity: [from, to] },
            {
                duration: MobileNavigation.motionDuration,
                easing: MobileNavigation.motionEasing,
                fill: 'forwards',
            },
        );
        return this.animation;
    }

    private setExpanded(expanded: boolean): void {
        for (const button of this.toggles) {
            button.setAttribute('aria-expanded', String(expanded));
        }
    }

    private restore(): void {
        this.animation?.cancel();
        this.animation = null;
        this.closing = false;
        this.dialog.removeAttribute(MobileNavigation.closingAttribute);
        document.body.classList.toggle(
            MobileNavigation.scrollLockClass,
            this.bodyWasLocked,
        );
        this.setExpanded(false);
        this.opener?.focus({ preventScroll: true });
    }
}

function initMobileNavigation(): void {
    const dialog = document.querySelector<HTMLDialogElement>(
        MobileNavigationSelector.Dialog,
    );
    if (dialog) {
        new MobileNavigation(dialog);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileNavigation);
} else {
    initMobileNavigation();
}
