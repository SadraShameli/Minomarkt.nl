import Modal from 'bootstrap/js/dist/modal';

import { syncWishlist } from '~/scripts/blocks/wishlist';
import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import {
    formatCurrency,
    prepareOptions,
} from '~/scripts/components/product-options';
import {
    changeText,
    HeightGlide,
    isZoomedIn,
    Skeleton,
    WindowStep,
} from '~/scripts/utils';

interface OrderWindowOptions {
    id: string;
    content: BuyModalContent;
    triggers: string;
    idOf: (trigger: HTMLElement) => number;
}

const BODY_SELECTOR = '[data-mino-window-body]';
const TITLE_SELECTOR = '[data-mino-window-title]';
const TOTAL_SELECTOR = '[data-mino-window-total]';
const SPOKEN_SELECTOR = '[data-mino-window-spoken]';
const QUANTITY_SELECTOR = '[data-mino-qty-input]';
const ANIMATED_CLASS = 'fade';
const OPEN_CLASS = 'show';
const WAITING_SELECTOR = '[data-mino-window-waiting]';
const WAITING_PART_SELECTOR = '[data-mino-change="window"]';
const SCROLLER_SELECTOR = '[data-mino-window-scroll]';
const DETAILS_SELECTOR = '[data-mino-window-details]';

function limitQuantity(input: HTMLInputElement): void {
    const min = Number(input.min);
    const max = Number(input.max);
    const quantity = Math.trunc(Number(input.value));
    input.value = String(Math.min(max, Math.max(min, quantity)));
}

export class OrderWindow {
    private readonly modal: Modal;
    private origin: HTMLElement | null = null;
    private originIndex = 0;
    private originId = 0;
    private closing = false;
    private startAt: (() => void) | null = null;

    private constructor(
        public readonly element: HTMLElement,
        public readonly body: HTMLElement,
        private readonly options: OrderWindowOptions,
    ) {
        this.modal = Modal.getOrCreateInstance(element);
        const step = new WindowStep(() => this.hide());
        element.addEventListener('show.bs.modal', () => step.hold());
        HeightGlide.on(body);
        element.addEventListener('change', ({ target }) => {
            if (
                target instanceof HTMLInputElement &&
                target.matches(QUANTITY_SELECTOR)
            ) {
                limitQuantity(target);
            }
        });
        element.addEventListener(
            'scroll',
            ({ target }) => {
                if (
                    target instanceof HTMLElement &&
                    target.matches(SCROLLER_SELECTOR)
                ) {
                    target.toggleAttribute(
                        'data-mino-scrolled',
                        target.scrollTop > 0,
                    );
                }
            },
            { capture: true, passive: true },
        );
        element.addEventListener('shown.bs.modal', () => {
            element.classList.add(ANIMATED_CLASS);
            this.focusStart();
        });
        element.addEventListener('hide.bs.modal', () => {
            this.closing = true;
            step.release();
            BuyModalContent.cancelPendingOpen();
        });
        element.addEventListener('hidden.bs.modal', () => {
            this.closing = false;
            element.classList.remove(ANIMATED_CLASS);
            this.restoreFocus();
        });

        const viewport = window.visualViewport;
        if (viewport) {
            const updateViewport = (): void => this.updateViewport(viewport);
            const updateWhenOpen = (): void => {
                if (element.classList.contains(OPEN_CLASS)) {
                    updateViewport();
                }
            };
            element.addEventListener('show.bs.modal', updateViewport);
            viewport.addEventListener('resize', updateWhenOpen);
            viewport.addEventListener('scroll', updateWhenOpen);
        }
    }

    static create(options: OrderWindowOptions): OrderWindow | null {
        const element = document.getElementById(options.id);
        const body = element?.querySelector<HTMLElement>(BODY_SELECTOR);

        return element && body ? new OrderWindow(element, body, options) : null;
    }

    get isClosing(): boolean {
        return this.closing;
    }

    async open(
        id: number,
        trigger: HTMLElement,
        prepare: () => void,
    ): Promise<void> {
        let isWaiting = false;
        await this.options.content.open(id, {
            giveUp: () => this.hide(),
            present: (content) => {
                this.body.replaceChildren(content);
                prepareOptions(this.body);
                this.hideOwnLink();
                this.startAt = null;
                prepare();
                if (isWaiting) {
                    syncWishlist();
                    this.focusStart();
                } else {
                    this.show(trigger);
                }
            },
            wait: () => {
                isWaiting = true;

                return this.wait(trigger);
            },
        });
    }

    show(trigger: HTMLElement): void {
        if (this.closing) {
            this.element.addEventListener(
                'hidden.bs.modal',
                () => this.show(trigger),
                { once: true },
            );
            return;
        }
        this.origin = trigger;
        this.originIndex = this.triggers().indexOf(trigger);
        this.originId = this.options.idOf(trigger);
        syncWishlist();
        this.modal.show(trigger);
    }

    private wait(trigger: HTMLElement): Skeleton {
        const template =
            this.element.querySelector<HTMLTemplateElement>(WAITING_SELECTOR);
        this.body.replaceChildren(
            ...(template ? [document.importNode(template.content, true)] : []),
        );
        this.show(trigger);

        return Skeleton.start({
            marks: () => this.body.querySelectorAll(WAITING_PART_SELECTOR),
        });
    }

    hide(): void {
        this.modal.hide();
    }

    quantity(): number {
        const input =
            this.body.querySelector<HTMLInputElement>(QUANTITY_SELECTOR);
        return Number(input?.value ?? 1);
    }

    setQuantity(quantity: number): void {
        const input =
            this.body.querySelector<HTMLInputElement>(QUANTITY_SELECTOR);
        if (input) {
            input.value = String(quantity);
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    showTotal(unitPrice: number): void {
        const total = this.body.querySelector(TOTAL_SELECTOR);
        const spoken = this.body.querySelector(SPOKEN_SELECTOR);
        const amount = formatCurrency(unitPrice * this.quantity());
        if (total) {
            changeText(total, amount);
        }
        if (spoken) {
            spoken.textContent = amount;
        }
    }

    focus(element: HTMLElement | null): boolean {
        if (
            !element?.isConnected ||
            element.matches(':disabled') ||
            element.closest('[hidden], [inert]') ||
            element.getClientRects().length === 0 ||
            window.getComputedStyle(element).visibility === 'hidden'
        ) {
            return false;
        }
        this.options.content.restoreFocus(element);
        return document.activeElement === element;
    }

    private triggers(): HTMLElement[] {
        return Array.from(
            document.querySelectorAll<HTMLElement>(this.options.triggers),
        );
    }

    private hideOwnLink(): void {
        const link =
            this.body.querySelector<HTMLAnchorElement>(DETAILS_SELECTOR);
        if (link) {
            link.hidden = link.pathname === window.location.pathname;
        }
    }

    beginAt(start: () => void): void {
        this.startAt = start;
    }

    private focusStart(): void {
        const start = this.startAt;
        this.startAt = null;
        if (start) {
            start();

            return;
        }
        this.focus(this.body.querySelector<HTMLElement>(TITLE_SELECTOR));
    }

    private updateViewport(viewport: VisualViewport): void {
        if (isZoomedIn()) {
            return;
        }
        this.element.style.setProperty(
            '--window-viewport-height',
            `${viewport.height}px`,
        );
        this.element.style.setProperty(
            '--window-viewport-top',
            `${viewport.offsetTop}px`,
        );
    }

    private restoreFocus(): void {
        const origin = this.origin;
        this.origin = null;
        if (this.focus(origin)) {
            return;
        }

        const triggers = this.triggers();
        const replacement = triggers.find(
            (trigger) => this.options.idOf(trigger) === this.originId,
        );
        if (this.focus(replacement ?? null)) {
            return;
        }
        const nearby =
            triggers[
                Math.max(0, Math.min(this.originIndex, triggers.length - 1))
            ];
        if (this.focus(nearby ?? null)) {
            return;
        }
        if (triggers.some((trigger) => this.focus(trigger))) {
            return;
        }

        const fallback =
            document.querySelector<HTMLElement>('main, [role="main"]') ??
            document.body;
        const needsTabIndex = !fallback.hasAttribute('tabindex');
        if (needsTabIndex) {
            fallback.tabIndex = -1;
            fallback.addEventListener(
                'blur',
                () => fallback.removeAttribute('tabindex'),
                { once: true },
            );
        }
        if (!this.focus(fallback) && needsTabIndex) {
            fallback.removeAttribute('tabindex');
        }
    }
}
