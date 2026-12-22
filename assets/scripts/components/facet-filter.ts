import { ScrollLock } from '~/scripts/utils';

enum FacetFilterSelector {
    Overview = '[data-mino-facet-overview]',
    Toggle = '[data-mino-filter-toggle]',
    Dropdown = '[data-mino-filter-dropdown]',
    Panels = '[data-mino-filter-panels]',
    Panel = '[data-mino-filter-panel]',
    Reset = '[data-mino-filter-reset]',
    ResetHome = '[data-mino-filter-reset-home]',
    Dialog = '[data-mino-filter-dialog]',
    Title = '[data-mino-filter-title]',
    Body = '[data-mino-filter-body]',
    Footer = '[data-mino-filter-footer]',
    Close = '[data-mino-filter-close]',
    Count = '[data-mino-filter-count]',
    CountLabel = '[data-mino-filter-count-label]',
    Label = '[data-mino-filter-label]',
    Badges = '[data-mino-filter-badges]',
    Badge = '[data-mino-filter-badge]',
    BadgeCount = '[data-mino-filter-badge-count]',
    CheckedChoice = '.facetwp-checkbox.checked',
    ChoiceLabel = '.facetwp-display-value',
}

enum FacetFilterBadge {
    Class = 'mino-facet-overview__badge',
    Attribute = 'data-mino-filter-badge',
}

const DesktopToken = '--mino-facet-desktop';
const ClosingAttribute = 'data-mino-filter-closing';
const PositionedAttribute = 'data-mino-filter-positioned';
const DropdownGap = 8;
const MinimumDropdownHeight = 176;
const ViewportInset = 12;
const FacetClassPrefix = '.facetwp-facet-';
const FacetLoadedEvent = 'facetwp-loaded';

export class FacetFilter {
    public constructor(overview: HTMLElement) {
        const dropdown = overview.querySelector<HTMLElement>(
            FacetFilterSelector.Dropdown,
        );
        const panels = overview.querySelector(FacetFilterSelector.Panels);
        const reset = overview.querySelector(FacetFilterSelector.Reset);
        const resetHome = overview.querySelector(FacetFilterSelector.ResetHome);
        const dialog = overview.querySelector<HTMLDialogElement>(
            FacetFilterSelector.Dialog,
        );
        const title = dialog?.querySelector(FacetFilterSelector.Title);
        const body = dialog?.querySelector(FacetFilterSelector.Body);
        const footer = dialog?.querySelector(FacetFilterSelector.Footer);
        const countLabel = dialog?.querySelector<HTMLElement>(
            FacetFilterSelector.CountLabel,
        );
        const count = overview.querySelector(FacetFilterSelector.Count);

        if (
            !dropdown ||
            !panels ||
            !reset ||
            !resetHome ||
            !dialog ||
            !title ||
            !body ||
            !footer ||
            !countLabel ||
            !count
        ) {
            return;
        }

        const toggles = overview.querySelectorAll<HTMLButtonElement>(
            FacetFilterSelector.Toggle,
        );
        const groups = panels.querySelectorAll<HTMLElement>(
            FacetFilterSelector.Panel,
        );
        const scrollLock = new ScrollLock(dialog);
        let active: HTMLButtonElement | null = null;
        let opener: HTMLButtonElement | null = null;
        const isDesktop = (): boolean =>
            getComputedStyle(overview).getPropertyValue(DesktopToken).trim() ===
            '1';

        const showGroup = (button: HTMLButtonElement | null): void => {
            for (const group of groups) {
                group.hidden = group.id !== button?.dataset.minoFilterToggle;
            }
        };

        const nativeDropdown = typeof dropdown.showPopover === 'function';
        const dropdownOpen = (): boolean =>
            nativeDropdown
                ? dropdown.matches(':popover-open')
                : !dropdown.hidden;
        dropdown.hidden = !nativeDropdown;
        if (!nativeDropdown) {
            dropdown.removeAttribute('popover');
        }

        const updateControls = (): void => {
            const desktop = isDesktop();
            for (const button of toggles) {
                button.setAttribute(
                    'aria-controls',
                    desktop ? dropdown.id : dialog.id,
                );
                if (desktop) {
                    button.removeAttribute('aria-haspopup');
                } else {
                    button.setAttribute('aria-haspopup', 'dialog');
                }
                if (nativeDropdown) {
                    button.popoverTargetElement = desktop ? dropdown : null;
                }
                button.setAttribute(
                    'aria-expanded',
                    String(desktop ? button === active : button === opener),
                );
            }
        };

        const clearDropdown = (): void => {
            active = null;
            dropdown.removeAttribute(PositionedAttribute);
            updateControls();
        };

        const hideDropdown = (): void => {
            if (nativeDropdown) {
                dropdown.hidePopover();
                return;
            }

            dropdown.hidden = true;
            clearDropdown();
        };

        const placeDropdown = (reveal = false): void => {
            if (!active || !dropdownOpen()) {
                return;
            }

            let anchor = active.getBoundingClientRect();
            const { clientHeight, clientWidth } = document.documentElement;
            if (anchor.bottom <= 0 || anchor.top >= clientHeight) {
                hideDropdown();
                return;
            }

            const dropdownFrame = dropdown.offsetHeight - panels.clientHeight;
            const minimum = Math.min(
                MinimumDropdownHeight,
                panels.scrollHeight + dropdownFrame,
            );
            const available =
                clientHeight - anchor.bottom - DropdownGap - ViewportInset;
            if (reveal && available < minimum) {
                window.scrollBy({
                    top: minimum - available,
                    behavior: 'instant',
                });
                anchor = active.getBoundingClientRect();
            }

            const top = anchor.bottom + DropdownGap;
            const left = Math.max(
                ViewportInset,
                Math.min(
                    anchor.left,
                    clientWidth - dropdown.offsetWidth - ViewportInset,
                ),
            );
            dropdown.style.setProperty(
                '--mino-facet-dropdown-left',
                `${left}px`,
            );
            dropdown.style.setProperty('--mino-facet-dropdown-top', `${top}px`);
            dropdown.style.setProperty(
                '--mino-facet-dropdown-height',
                `${Math.max(0, clientHeight - top - ViewportInset)}px`,
            );
            dropdown.setAttribute(PositionedAttribute, '');
        };

        const defaultCount = countLabel.textContent;
        const showLabel = countLabel.dataset.minoFilterShowLabel ?? '';
        const updateCount = (): void => {
            const total = count.textContent?.trim() ?? '';
            if (total === '') {
                countLabel.textContent = defaultCount;
                return;
            }

            countLabel.textContent =
                Number.parseInt(total, 10) > 0
                    ? `${showLabel} ${total}`
                    : total;
        };

        const updateBadges = (): void => {
            for (const button of toggles) {
                const facet = overview.querySelector(
                    FacetClassPrefix +
                        CSS.escape(button.dataset.minoFilterFacet ?? ''),
                );
                const badges = button.querySelector<HTMLElement>(
                    FacetFilterSelector.Badges,
                );
                const total = badges?.querySelector(
                    FacetFilterSelector.BadgeCount,
                );
                if (!facet || !badges || !total) {
                    continue;
                }

                const choices = Array.from(
                    facet.querySelectorAll<HTMLElement>(
                        FacetFilterSelector.CheckedChoice,
                    ),
                    (choice) => ({
                        value: choice.dataset.value ?? '',
                        label:
                            choice
                                .querySelector(FacetFilterSelector.ChoiceLabel)
                                ?.textContent?.trim() ?? '',
                    }),
                ).filter((choice) => choice.label !== '');
                const current = Array.from(
                    badges.querySelectorAll<HTMLElement>(
                        FacetFilterSelector.Badge,
                    ),
                );
                const currentValues = new Set(
                    current.map((badge) => badge.dataset.minoFilterBadge),
                );
                if (
                    current.length === choices.length &&
                    choices.every((choice) => currentValues.has(choice.value))
                ) {
                    continue;
                }

                for (const badge of current) {
                    badge.remove();
                }
                const counter = total.parentElement;
                for (const choice of choices) {
                    const badge = document.createElement('span');
                    badge.className = FacetFilterBadge.Class;
                    badge.setAttribute(
                        FacetFilterBadge.Attribute,
                        choice.value,
                    );
                    badge.textContent = choice.label;
                    badges.insertBefore(badge, counter);
                }
                total.textContent = String(choices.length);
                badges.hidden = choices.length === 0;
            }
        };

        const closeDialog = async (): Promise<void> => {
            if (!dialog.open || dialog.hasAttribute(ClosingAttribute)) {
                return;
            }

            dialog.setAttribute(ClosingAttribute, '');
            await Promise.allSettled(
                dialog.getAnimations().map((animation) => animation.finished),
            );
            if (dialog.hasAttribute(ClosingAttribute)) {
                dialog.close();
            }
        };

        for (const button of toggles) {
            button.addEventListener('click', () => {
                if (isDesktop()) {
                    if (dropdownOpen()) {
                        const sameButton = active === button;
                        if (sameButton && nativeDropdown) {
                            return;
                        }

                        hideDropdown();
                        if (sameButton) {
                            return;
                        }
                    }

                    active = button;
                    dropdown.setAttribute('aria-labelledby', button.id);
                    showGroup(button);
                    if (!nativeDropdown) {
                        dropdown.hidden = false;
                        placeDropdown(true);
                    }
                } else if (!dialog.open) {
                    opener = button;
                    title.textContent =
                        button
                            .querySelector(FacetFilterSelector.Label)
                            ?.textContent?.trim() ?? '';
                    body.append(panels);
                    footer.prepend(reset);
                    showGroup(button);
                    updateCount();
                    scrollLock.lock();
                    dialog.showModal();
                }
                updateControls();
            });
        }

        if (nativeDropdown) {
            dropdown.addEventListener('beforetoggle', (event) => {
                if (event.newState === 'closed') {
                    clearDropdown();
                }
            });
            dropdown.addEventListener('toggle', (event) => {
                if (event.newState === 'open') {
                    placeDropdown(true);
                }
            });
        } else {
            document.addEventListener('pointerdown', (event) => {
                const target = event.target;
                if (
                    active &&
                    target instanceof Node &&
                    !dropdown.contains(target) &&
                    !Array.from(toggles).some((button) =>
                        button.contains(target),
                    )
                ) {
                    hideDropdown();
                }
            });
            document.addEventListener('keydown', (event) => {
                if (active && event.key === 'Escape') {
                    const trigger = active;
                    hideDropdown();
                    trigger.focus({ preventScroll: true });
                }
            });
        }

        for (const closer of dialog.querySelectorAll(
            FacetFilterSelector.Close,
        )) {
            closer.addEventListener('click', () => void closeDialog());
        }

        dialog.addEventListener('cancel', (event) => {
            event.preventDefault();
            void closeDialog();
        });

        dialog.addEventListener('close', () => {
            scrollLock.release();
            dialog.removeAttribute(ClosingAttribute);
            dropdown.append(panels);
            resetHome.append(reset);
            const previousOpener = opener;
            opener = null;
            showGroup(null);
            updateControls();
            previousOpener?.focus({ preventScroll: true });
        });

        const resize = new ResizeObserver(() => {
            if (isDesktop()) {
                if (dialog.open) {
                    dialog.close();
                }
                placeDropdown();
            } else if (active) {
                hideDropdown();
            }
            updateControls();
        });

        const results = new MutationObserver(updateCount);
        results.observe(count, {
            childList: true,
            subtree: true,
            characterData: true,
        });

        updateBadges();
        document.addEventListener(FacetLoadedEvent, updateBadges);
        showGroup(null);
        updateControls();
        resize.observe(overview);
        resize.observe(panels);
        window.addEventListener('resize', () => placeDropdown());
        window.addEventListener('scroll', () => placeDropdown(), {
            passive: true,
        });
    }
}

function initFacetFilters(): void {
    for (const overview of document.querySelectorAll<HTMLElement>(
        FacetFilterSelector.Overview,
    )) {
        new FacetFilter(overview);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFacetFilters);
} else {
    initFacetFilters();
}
