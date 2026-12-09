import { Dropdown } from 'bootstrap';

import { on } from '~/scripts/utils';

enum DesktopNavigationSelector {
    Root = '[data-mino-desktop-menu]',
    Header = '[data-mino-header]',
    Toggle = '[data-mino-desktop-trigger]',
    Link = 'a[href]',
    Item = '[data-mino-menu-item]',
}

enum NavigationKey {
    Home = 'Home',
    End = 'End',
    Escape = 'Escape',
}

export class DesktopNavigation {
    private readonly toggles: readonly HTMLButtonElement[];
    private readonly header: HTMLElement | null;
    private readonly hover = window.matchMedia(
        '(hover: hover) and (pointer: fine)',
    );
    private hoverTimer: number | undefined;
    private pointerItem: HTMLElement | null = null;
    private static readonly hoverOpenDelay = 75;
    private static readonly hoverCloseDelay = 150;

    public constructor(private readonly root: HTMLElement) {
        this.header = root.closest<HTMLElement>(
            DesktopNavigationSelector.Header,
        );
        this.toggles = Array.from(
            root.querySelectorAll<HTMLButtonElement>(
                DesktopNavigationSelector.Toggle,
            ),
        );
        for (const toggle of this.toggles) {
            const item = toggle.closest<HTMLElement>(
                DesktopNavigationSelector.Item,
            );
            item?.addEventListener('pointerenter', (event) => {
                if (event.pointerType !== 'mouse' || !this.hover.matches) {
                    return;
                }
                this.clearHover();
                this.pointerItem = item ?? null;
                const focused = document.activeElement;
                if (
                    focused instanceof HTMLInputElement ||
                    focused instanceof HTMLTextAreaElement ||
                    (focused instanceof HTMLElement &&
                        focused.isContentEditable)
                ) {
                    return;
                }
                if (toggle.getAttribute('aria-expanded') !== 'true') {
                    this.hoverTimer = window.setTimeout(
                        () => this.openFromPointer(toggle),
                        DesktopNavigation.hoverOpenDelay,
                    );
                }
            });
            item?.addEventListener('pointerleave', (event) => {
                if (event.pointerType !== 'mouse' || !this.hover.matches) {
                    return;
                }
                this.clearHover();
                this.pointerItem = null;
                this.hoverTimer = window.setTimeout(() => {
                    if (!item?.contains(document.activeElement)) {
                        Dropdown.getInstance(toggle)?.hide();
                    }
                }, DesktopNavigation.hoverCloseDelay);
            });
            toggle.addEventListener('click', () => this.clearHover());
        }
        root.addEventListener('show.bs.dropdown', (event) => {
            this.clearHover();
            this.position();
            const panel = this.eventPanel(event);
            if (panel) {
                panel.inert = false;
            }
            for (const toggle of this.toggles) {
                if (toggle !== event.target) {
                    Dropdown.getInstance(toggle)?.hide();
                }
            }
        });
        root.addEventListener('hidden.bs.dropdown', (event) => {
            this.clearHover();
            const panel = this.eventPanel(event);
            if (panel) {
                panel.inert = true;
            }
        });
        window.addEventListener('keydown', (event) => this.navigate(event), {
            capture: true,
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === NavigationKey.Escape) {
                this.close();
            }
        });
        root.addEventListener('focusout', () => {
            queueMicrotask(() => {
                const active = this.active();
                const hovered = active && this.pointerItem?.contains(active);
                if (!this.root.contains(document.activeElement) && !hovered) {
                    this.close();
                }
            });
        });
        window.addEventListener('resize', () => {
            this.clearHover();
            const active = this.active();
            if (active && !active.getClientRects().length) {
                this.close();
            } else if (active) {
                this.position();
            }
        });
        window.addEventListener(
            'scroll',
            () => {
                if (this.active()) {
                    this.position();
                }
            },
            { passive: true },
        );
        on('mino:search:opening', ({ waitFor }) => {
            this.close();
            waitFor(
                Promise.allSettled(
                    this.root
                        .getAnimations({ subtree: true })
                        .map((animation) => animation.finished),
                ).then(() => undefined),
            );
        });
    }

    private openFromPointer(toggle: HTMLButtonElement): void {
        const previous = document.activeElement;
        Dropdown.getOrCreateInstance(toggle).show();
        if (
            previous === document.body ||
            previous === document.documentElement
        ) {
            toggle.blur();
        } else if (previous instanceof HTMLElement && previous !== toggle) {
            previous.focus({ preventScroll: true });
        }
    }

    private clearHover(): void {
        window.clearTimeout(this.hoverTimer);
        this.hoverTimer = undefined;
    }

    private position(): void {
        if (this.header) {
            this.root.style.setProperty(
                '--mino-menu-top',
                `${Math.max(0, this.header.getBoundingClientRect().bottom)}px`,
            );
        }
    }

    private eventPanel(event: Event): HTMLElement | null {
        return event.target instanceof HTMLButtonElement &&
            this.toggles.includes(event.target)
            ? this.panel(event.target)
            : null;
    }

    private active(): HTMLButtonElement | undefined {
        return this.toggles.find(
            (toggle) => toggle.getAttribute('aria-expanded') === 'true',
        );
    }

    private close(): void {
        this.clearHover();
        this.pointerItem = null;
        for (const toggle of this.toggles) {
            Dropdown.getInstance(toggle)?.hide();
        }
    }

    private panel(toggle: HTMLButtonElement): HTMLElement | null {
        const id = toggle.getAttribute('aria-controls');
        const panel = id ? document.getElementById(id) : null;
        return panel && this.root.contains(panel) ? panel : null;
    }

    private navigate(event: KeyboardEvent): void {
        if (
            !(event.target instanceof Element) ||
            !this.root.contains(event.target)
        ) {
            return;
        }

        const toggle = this.active();
        if (toggle && event.key === NavigationKey.Escape) {
            event.preventDefault();
            event.stopPropagation();
            this.close();
            toggle.focus({ preventScroll: true });
            return;
        }
        const panel = toggle ? this.panel(toggle) : null;
        if (
            !panel?.contains(event.target) ||
            (event.key !== NavigationKey.Home &&
                event.key !== NavigationKey.End)
        ) {
            return;
        }

        const links = Array.from(
            panel.querySelectorAll<HTMLAnchorElement>(
                DesktopNavigationSelector.Link,
            ),
        );
        if (links.length === 0) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        const next = event.key === NavigationKey.End ? links.length - 1 : 0;
        links[next]?.focus();
    }
}

function initDesktopNavigation(): void {
    const root = document.querySelector<HTMLElement>(
        DesktopNavigationSelector.Root,
    );
    if (root) {
        new DesktopNavigation(root);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDesktopNavigation);
} else {
    initDesktopNavigation();
}
