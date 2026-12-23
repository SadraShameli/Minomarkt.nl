import type { MinoToastSource, ToastMessage } from '~/scripts/types';

import { MessageCard } from './message-card';
import { MessagePlace } from './message-place';
import { arrangePile, enterPile, LEAVE_MS, leavePile } from './pile';

enum StackSelector {
    Card = '[data-mino-toast]',
    Count = '[data-mino-toasts-count]',
    Polite = '[data-mino-toasts-polite]',
    Region = '[data-mino-toasts]',
    Scroller = '[data-mino-toasts-scroller]',
    Stack = '[data-mino-toasts-stack]',
    Urgent = '[data-mino-toasts-urgent]',
}

const READY_CLASS = 'mino-toasts--ready';
const SCROLLS_CLASS = 'mino-toasts--scrolls';
const OPEN_CLASS = 'mino-toasts__stack--open';
const LIGHT_CLASS = 'mino-toasts__stack--light';
const MOST_CARDS = 4;
const CLOSE_FAN_MS = 180;
const SPEAK_MS = 100;

export class MessageStack {
    private readonly cards: MessageCard[] = [];

    private readonly sizes = new ResizeObserver(() => this.arrange());

    private cameFrom: HTMLElement | null = null;

    private closing = 0;

    private hasFocus = false;

    private isOpen = false;

    private isPointedAt = false;

    private readonly place: MessagePlace;

    private constructor(
        private readonly region: HTMLElement,
        private readonly scroller: HTMLElement,
        private readonly stack: HTMLElement,
        private readonly count: HTMLElement,
        private readonly undo: (keys: readonly string[]) => void,
    ) {
        this.place = new MessagePlace(region, () => this.fit());
        region.popover = 'manual';
        region.classList.add(READY_CLASS);
        this.place.watch();
        this.listen();
        stack
            .querySelectorAll<HTMLElement>(StackSelector.Card)
            .forEach((element) => {
                element.remove();
                this.add(MessageCard.adopt(element));
            });
    }

    public static find(
        undo: (keys: readonly string[]) => void,
    ): MessageStack | null {
        const region = document.querySelector<HTMLElement>(
            StackSelector.Region,
        );
        const [scroller, stack, count] = [
            StackSelector.Scroller,
            StackSelector.Stack,
            StackSelector.Count,
        ].map((selector) => region?.querySelector<HTMLElement>(selector));

        return region && scroller && stack && count
            ? new MessageStack(region, scroller, stack, count, undo)
            : null;
    }

    public show(message: ToastMessage): void {
        const card = message.message === '' ? null : MessageCard.of(message);
        if (card) {
            this.add(card);
        }
    }

    public replace(
        source: MinoToastSource,
        messages: readonly ToastMessage[],
    ): void {
        const cards = messages
            .map((message) => MessageCard.of({ ...message, source }))
            .filter((card) => card !== null);
        const texts = new Set(cards.map(({ text }) => text));
        this.cards
            .filter((card) => card.source === source && !texts.has(card.text))
            .forEach((card) => this.close(card));
        cards
            .filter(
                ({ text }) => !this.cards.some((card) => card.text === text),
            )
            .forEach((card) => this.add(card));
    }

    private add(card: MessageCard): void {
        const same = this.cards.find(
            ({ isError, text, undoKeys }) =>
                text === card.text &&
                isError === card.isError &&
                undoKeys.join() === card.undoKeys.join(),
        );
        if (same) {
            this.forget(same);
            same.element.remove();
        }

        this.cards.unshift(card);
        this.region.dataset.minoToastsUsed = '';
        this.stack.insertBefore(card.element, this.count);
        this.place.show();
        this.sizes.observe(card.body);
        this.arrange();
        enterPile(card.element);
        this.speak(card);
        if (this.cards.length > MOST_CARDS) {
            const older = this.cards.slice(1).reverse();
            const surplus =
                older.find(({ mayLeave }) => mayLeave) ??
                older.find(({ isError }) => !isError) ??
                older[0];
            if (surplus) {
                this.close(surplus);
            }
        }
    }

    private speak({ isError, text }: MessageCard): void {
        const voice = this.region.querySelector<HTMLElement>(
            isError ? StackSelector.Urgent : StackSelector.Polite,
        );
        if (voice) {
            voice.textContent = '';
            window.setTimeout(() => {
                voice.textContent = text;
            }, SPEAK_MS);
        }
    }

    private forget(card: MessageCard): void {
        card.hold();
        this.sizes.unobserve(card.body);
        this.cards.splice(this.cards.indexOf(card), 1);
    }

    private close(card: MessageCard): void {
        const position = this.cards.indexOf(card);
        if (position < 0) {
            return;
        }

        const { element } = card;
        const isFocused =
            this.hasFocus && element.contains(document.activeElement);
        this.forget(card);
        leavePile(element);
        element.inert = true;
        window.setTimeout(() => {
            element.remove();
            if (this.cards.length === 0) {
                this.place.hide();
            }
        }, LEAVE_MS);

        this.isOpen = this.isOpen && this.cards.length > 1;
        this.arrange();
        const next =
            this.cards[Math.min(position, this.cards.length - 1)]?.closeButton;
        if (!next) {
            this.isPointedAt = false;
            this.hasFocus = false;
        }
        if (isFocused) {
            (next ?? this.cameFrom)?.focus({ preventScroll: true });
        }
    }

    private fan(isOpen: boolean): void {
        this.isOpen = isOpen && this.cards.length > 1;
        this.arrange();
    }

    private arrange(): void {
        const [front] = this.cards;
        if (!front) {
            this.count.hidden = true;
            return;
        }

        arrangePile(
            this.stack,
            this.cards.map(({ body, element }) => ({
                element,
                height: body.offsetHeight,
            })),
        );
        this.cards.forEach(({ element }, position) => {
            element.inert = !this.isOpen && position > 0;
        });
        front.isSeen = true;
        this.cards.forEach((card) => {
            card.isSeen ||= this.isOpen;
        });

        this.stack.classList.toggle(OPEN_CLASS, this.isOpen);
        this.stack.classList.toggle(LIGHT_CLASS, front.isError);
        this.label();
        this.place.plan();
        this.fit();
        this.time();
    }

    private label(): void {
        const { minoToastsLess, minoToastsMore } = this.region.dataset;
        const amount = String(this.cards.length);
        this.count.hidden = this.cards.length < 2;
        this.count.textContent = amount;
        this.count.setAttribute('aria-expanded', String(this.isOpen));
        this.count.setAttribute(
            'aria-label',
            this.isOpen
                ? (minoToastsLess ?? '')
                : (minoToastsMore ?? '').replace('%d', amount),
        );
    }

    private fit(): void {
        const scrolls =
            this.isOpen && this.stack.offsetHeight > this.place.height;
        if (scrolls !== this.region.classList.contains(SCROLLS_CLASS)) {
            this.region.classList.toggle(SCROLLS_CLASS, scrolls);
            this.scroller.scrollTop = this.scroller.scrollHeight;
        }
    }

    private time(): void {
        const isHeld =
            this.isOpen || this.isPointedAt || this.hasFocus || document.hidden;
        this.cards.forEach((card) => {
            if (isHeld) {
                card.hold();
            } else {
                card.run(() => this.close(card));
            }
        });
    }

    private listen(): void {
        this.stack.addEventListener('pointerenter', ({ pointerType }) => {
            if (pointerType === 'mouse') {
                window.clearTimeout(this.closing);
                this.isPointedAt = true;
                this.fan(true);
            }
        });
        this.stack.addEventListener('pointerleave', ({ pointerType }) => {
            if (pointerType === 'mouse') {
                this.isPointedAt = false;
                this.closing = window.setTimeout(
                    () => this.fan(this.hasFocus),
                    CLOSE_FAN_MS,
                );
            }
        });
        this.stack.addEventListener('focusin', ({ relatedTarget, target }) => {
            if (
                relatedTarget instanceof HTMLElement &&
                !this.stack.contains(relatedTarget)
            ) {
                this.cameFrom = relatedTarget;
            }
            this.hasFocus =
                target instanceof Element && target.matches(':focus-visible');
            if (this.hasFocus) {
                this.fan(true);
            }
        });
        this.stack.addEventListener('focusout', ({ relatedTarget }) => {
            if (
                relatedTarget instanceof Node &&
                !this.stack.contains(relatedTarget)
            ) {
                this.hasFocus = false;
                this.fan(this.isPointedAt);
            }
        });
        this.stack.addEventListener('click', ({ target }) => {
            if (target instanceof Element) {
                this.click(target);
            }
        });
        this.stack.addEventListener('keydown', (event) => {
            const [front] = this.cards;
            if (event.key === 'Escape' && front) {
                event.preventDefault();
                event.stopPropagation();
                this.close(front);
            }
        });
        document.addEventListener(
            'pointerdown',
            ({ target }) => {
                if (
                    this.isOpen &&
                    target instanceof Node &&
                    !this.stack.contains(target)
                ) {
                    this.hasFocus = false;
                    this.fan(false);
                }
            },
            true,
        );
        document.addEventListener('visibilitychange', () => this.time());
    }

    private click(target: Element): void {
        const card = this.cards.find(({ element }) => element.contains(target));
        if (card?.closes(target)) {
            this.close(card);
        } else if (card?.undoes(target)) {
            this.close(card);
            if (card.undo) {
                card.undo();
            } else {
                this.undo(card.undoKeys);
            }
        } else if (
            this.count.contains(target) ||
            (!this.isOpen && !target.closest('a, button'))
        ) {
            this.fan(this.isPointedAt || !this.isOpen);
        }
    }
}
