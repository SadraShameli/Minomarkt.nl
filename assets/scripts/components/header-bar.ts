import { on, ScrollLock } from '~/scripts/utils';

enum HeaderBarSelector {
    Root = '[data-mino-header-bar]',
    Dim = '[data-mino-header-bar-dim]',
    Trigger = '[data-mino-header-bar-open]',
    Panel = '[data-mino-header-bar-panel]',
    Section = '[data-mino-header-bar-section]',
    Focus = '[data-mino-header-bar-focus]',
    Dish = '[data-mino-header-bar-dish]',
    Picture = '[data-mino-header-bar-picture]',
    Cart = '[data-mino-header-bar-cart]',
    Count = '[data-cart-count]',
    OrderBar = '[data-mino-order-bar]',
}

enum HeaderBarKey {
    Escape = 'Escape',
    Space = ' ',
}

const OPEN_CLASS = 'mino-header-bar-open';
const PICTURE_ACTIVE_CLASS = 'mino-header-panel__picture--active';
const COUNT_CHANGED_CLASS = 'is-changed';
const WIDE_QUERY = '(min-width: 1081px)';

interface CartLabels {
    empty: string;
    one: string;
    many: string;
}

export class HeaderBar {
    private readonly triggers: readonly HTMLElement[];

    private readonly sections: readonly HTMLElement[];

    private readonly scrollLock: ScrollLock;

    private active: HTMLElement | null = null;

    private picture: HTMLImageElement | null = null;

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

        document
            .querySelector(HeaderBarSelector.Dim)
            ?.addEventListener('click', () => this.close());
        document.addEventListener('keydown', (event) => {
            if (event.key === HeaderBarKey.Escape) {
                this.close();
            }
        });
        root.addEventListener('focusout', ({ relatedTarget }) => {
            if (
                relatedTarget instanceof Element &&
                !root.contains(relatedTarget) &&
                !relatedTarget.closest(HeaderBarSelector.OrderBar)
            ) {
                this.close(false);
            }
        });
        window
            .matchMedia(WIDE_QUERY)
            .addEventListener('change', () => this.close(false));
        const showPicture = (event: Event): void => this.showPicture(event);
        panel.addEventListener('pointerover', showPicture);
        panel.addEventListener('focusin', showPicture);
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
        this.panel.scrollTop = 0;
        this.mark();
        document.body.classList.add(OPEN_CLASS);
        this.scrollLock.lock();
        opened
            ?.querySelector<HTMLElement>(HeaderBarSelector.Focus)
            ?.focus({ preventScroll: true });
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
        if (restoreFocus) {
            active.focus({ preventScroll: true });
        }
    }

    private mark(): void {
        for (const trigger of this.triggers) {
            trigger.setAttribute(
                'aria-expanded',
                String(trigger === this.active),
            );
        }
    }

    private showPicture(event: Event): void {
        const link =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>(HeaderBarSelector.Dish)
                : null;
        const section = link?.closest<HTMLElement>(HeaderBarSelector.Section);
        if (!link || !section) {
            return;
        }

        const pictures = Array.from(
            section.querySelectorAll<HTMLImageElement>(
                HeaderBarSelector.Picture,
            ),
        );
        const next = pictures.find(
            ({ dataset }) =>
                dataset.minoHeaderBarPicture === link.dataset.minoHeaderBarDish,
        );
        if (!next || next === this.picture) {
            return;
        }

        this.picture = next;
        next.hidden = false;
        const show = (): void => {
            if (this.picture !== next) {
                return;
            }

            for (const picture of pictures) {
                picture.classList.toggle(
                    PICTURE_ACTIVE_CLASS,
                    picture === next,
                );
            }
        };
        next.decode().then(show, show);
    }
}

export class HeaderBarCart {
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
        on('mino:cart:updated', () => this.animate());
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

    private animate(): void {
        const badge = this.badge();
        badge?.classList.remove(COUNT_CHANGED_CLASS);
        window.requestAnimationFrame(() => {
            badge?.classList.add(COUNT_CHANGED_CLASS);
        });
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
