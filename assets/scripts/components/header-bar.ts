import {
    foldDetails,
    isVisible,
    ScrollLock,
    WindowStep,
} from '~/scripts/utils';

import { followLinksWithPictures } from './header-bar-pictures';

enum HeaderBarSelector {
    Root = '[data-mino-header-bar]',
    Dim = '[data-mino-header-bar-dim]',
    Trigger = '[data-mino-header-bar-open]',
    Panel = '[data-mino-header-bar-panel]',
    Section = '[data-mino-header-bar-section]',
    Focus = '[data-mino-header-bar-focus]',
    Focusable = ':is(a[href], button, input, select, textarea, summary):not(:disabled, [tabindex="-1"])',
    Fold = 'details[open]',
    LatePhoto = 'img[loading="lazy"]:not([hidden])',
    Cart = '[data-mino-header-bar-cart]',
    Count = '[data-cart-count]',
    OrderBar = '[data-mino-order-bar]',
}

enum HeaderBarKey {
    Escape = 'Escape',
    Space = ' ',
    Tab = 'Tab',
}

const OPEN_CLASS = 'mino-header-bar-open';
const WIDE_QUERY = '(min-width: 67.5625em)';

interface CartLabels {
    empty: string;
    one: string;
    many: string;
}

export class HeaderBar {
    private readonly triggers: readonly HTMLElement[];

    private readonly sections: readonly HTMLElement[];

    private readonly scrollLock: ScrollLock;

    private readonly step = new WindowStep(() => this.close());

    private readonly wide = window.matchMedia(WIDE_QUERY);

    private active: HTMLElement | null = null;

    public constructor(
        private readonly root: HTMLElement,
        private readonly panel: HTMLElement,
    ) {
        this.scrollLock = new ScrollLock(panel);
        this.triggers = Array.from(
            root.querySelectorAll<HTMLElement>(HeaderBarSelector.Trigger),
        );
        this.sections = Array.from(
            panel.querySelectorAll<HTMLElement>(HeaderBarSelector.Section),
        );
        for (const trigger of this.triggers) {
            this.bind(trigger);
        }
        for (const section of this.sections) {
            foldDetails(Array.from(section.querySelectorAll('details')));
        }

        document
            .querySelector(HeaderBarSelector.Dim)
            ?.addEventListener('click', () => this.close());
        document.addEventListener('keydown', (event) => {
            if (event.key === HeaderBarKey.Escape) {
                this.close();
            }
        });
        root.addEventListener('keydown', (event) => this.guideFocus(event));
        root.addEventListener('focusout', ({ relatedTarget }) => {
            if (
                relatedTarget instanceof Element &&
                !root.contains(relatedTarget) &&
                !relatedTarget.closest(HeaderBarSelector.OrderBar)
            ) {
                this.close(false);
            }
        });
        this.wide.addEventListener('change', () => this.close(false));
        window.addEventListener('pageshow', ({ persisted }) => {
            if (persisted) {
                this.close(false);
            }
        });
        followLinksWithPictures(panel);
    }

    private bind(trigger: HTMLElement): void {
        const isLink = trigger instanceof HTMLAnchorElement;
        if (isLink) {
            trigger.setAttribute('role', 'button');
            trigger.addEventListener('keydown', (event) => {
                if (event.key === HeaderBarKey.Space) {
                    event.preventDefault();
                    this.toggle(trigger);
                }
            });
        }
        trigger.addEventListener('click', (event) => {
            if (isLink && (event.metaKey || event.ctrlKey || event.shiftKey)) {
                return;
            }

            event.preventDefault();
            this.toggle(trigger);
        });
    }

    private toggle(trigger: HTMLElement): void {
        if (this.active === trigger) {
            this.close();
        } else {
            this.open(trigger);
        }
    }

    private open(trigger: HTMLElement): void {
        this.active = trigger;
        let opened: HTMLElement | null = null;
        for (const section of this.sections) {
            section.hidden = section.id !== trigger.dataset.minoHeaderBarOpen;
            if (!section.hidden) {
                opened = section;
            }
        }
        opened
            ?.querySelectorAll<HTMLDetailsElement>(HeaderBarSelector.Fold)
            .forEach((fold) => {
                fold.open = false;
            });
        opened
            ?.querySelectorAll<HTMLImageElement>(HeaderBarSelector.LatePhoto)
            .forEach((photo) => {
                photo.loading = 'eager';
            });
        this.panel.scrollTop = 0;
        this.mark();
        document.body.classList.add(OPEN_CLASS);
        this.scrollLock.lock();
        if (!this.wide.matches) {
            this.step.hold();
        }
        const target = opened?.querySelector<HTMLElement>(
            HeaderBarSelector.Focus,
        );
        target?.focus({ preventScroll: true });
        if (target instanceof HTMLInputElement) {
            target.select();
        }
    }

    private close(restoreFocus = true): void {
        const { active } = this;
        if (!active) {
            return;
        }

        this.active = null;
        this.mark();
        document.body.classList.remove(OPEN_CLASS);
        this.scrollLock.release();
        this.step.release();
        if (restoreFocus) {
            active.focus({ preventScroll: true });
        }
    }

    private guideFocus(event: KeyboardEvent): void {
        const { active } = this;
        if (!active || event.key !== HeaderBarKey.Tab) {
            return;
        }

        const controls = this.focusable(this.root).filter(
            (element) => !this.panel.contains(element),
        );
        const inPanel = this.focusable(this.panel);
        const place = controls.indexOf(active) + 1;
        const order = [
            ...controls.slice(0, place),
            ...inPanel,
            ...controls.slice(place),
            ...this.focusable(document.body)
                .filter((element) => this.isBelow(element))
                .slice(0, 1),
        ];
        const current = order.findIndex(
            (element) => element === document.activeElement,
        );
        const next = order[current + (event.shiftKey ? -1 : 1)];
        if (current >= 0 && next) {
            event.preventDefault();
            next.focus();
        }
    }

    private isBelow(element: HTMLElement): boolean {
        return (
            !this.root.contains(element) &&
            (this.root.compareDocumentPosition(element) &
                Node.DOCUMENT_POSITION_FOLLOWING) !==
                0
        );
    }

    private focusable(area: HTMLElement): HTMLElement[] {
        return Array.from(
            area.querySelectorAll<HTMLElement>(HeaderBarSelector.Focusable),
        ).filter(
            (element) =>
                isVisible(element) && element.closest('[inert]') === null,
        );
    }

    private mark(): void {
        for (const trigger of this.triggers) {
            trigger.setAttribute(
                'aria-expanded',
                String(trigger === this.active),
            );
        }
    }
}

class HeaderBarCart {
    private readonly labels: CartLabels;

    public constructor(private readonly link: HTMLElement) {
        this.labels = {
            empty: link.getAttribute('aria-label') ?? '',
            many: link.dataset.minoHeaderBarCartMany ?? '',
            one: link.dataset.minoHeaderBarCartOne ?? '',
        };
        this.label();
        new MutationObserver(() => this.label()).observe(link, {
            characterData: true,
            childList: true,
            subtree: true,
        });
    }

    private badge(): HTMLElement | null {
        return this.link.querySelector<HTMLElement>(HeaderBarSelector.Count);
    }

    private label(): void {
        const count = Number(this.badge()?.dataset.cartCount ?? 0);
        const text = count === 1 ? this.labels.one : this.labels.many;
        this.link.setAttribute(
            'aria-label',
            count > 0 ? text.replace('%s', String(count)) : this.labels.empty,
        );
    }
}

function initHeaderBar(): void {
    const root = document.querySelector<HTMLElement>(HeaderBarSelector.Root);
    const panel = root?.querySelector<HTMLElement>(HeaderBarSelector.Panel);
    if (root && panel) {
        new HeaderBar(root, panel);
    }

    const cart = root?.querySelector<HTMLElement>(HeaderBarSelector.Cart);
    if (cart) {
        new HeaderBarCart(cart);
    }
}

initHeaderBar();
