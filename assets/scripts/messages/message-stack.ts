import type { MinoToastSource, ToastMessage } from '~/scripts/types';

import { StackPile } from '~/scripts/card-pile';
import {
    changeText,
    HAS_POPOVER,
    holdPress,
    MOTION_QUERY,
} from '~/scripts/utils';

import { MessageCard } from './message-card';
import { MessagePlace } from './message-place';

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
const LIGHT_CLASS = 'mino-toasts--light';
const MOST_CARDS = 4;
const CLOSE_FAN_MS = 180;
const SPEAK_MS = 100;
const FADE = {
    away: { duration: 180, easing: 'ease-in' },
    back: { duration: 240, easing: 'ease-out' },
} as const;

export class MessageStack {
    private readonly cards: MessageCard[] = [];

    private readonly sizes = new ResizeObserver(() => this.arrange());

    private cameFrom: HTMLElement | null = null;

    private closing = 0;

    private hasFocus = false;

    private isOpen = false;

    private isPointedAt = false;

    private fading: Animation | null = null;

    private isFading = false;

    private leaving: readonly MessageCard[] = [];

    private waiting: MessageCard[] = [];

    private readonly pile: StackPile;

    private readonly place: MessagePlace;

    private constructor(
        private readonly region: HTMLElement,
        private readonly scroller: HTMLElement,
        stack: HTMLElement,
        private readonly count: HTMLElement,
        private readonly undo: (keys: readonly string[]) => void,
    ) {
        const printed = stack.querySelectorAll<HTMLElement>(StackSelector.Card);
        const pile = new StackPile(
            stack,
            (face) => this.isOpen || face === this.cards[0]?.element,
            (face, side) => this.swipe(face, side),
            () => this.arrange(),
        );
        const { cards } = this;
        this.pile = pile;
        this.place = new MessagePlace(region, {
            get closedHeight() {
                return pile.closedHeight;
            },
            get frontHeight() {
                return pile.frontHeight;
            },
            get hasConfirmations() {
                return cards.some(({ onlyConfirms }) => onlyConfirms);
            },
            leave: (confirmationsToo) => this.fadeAway(confirmationsToo),
            moved: () => this.arrange(),
            silence: () => this.silence(),
        });
        if (HAS_POPOVER) {
            region.popover = 'manual';
        }
        region.classList.add(READY_CLASS);
        this.place.watch();
        this.listen();
        printed.forEach((element) => {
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

    public adopt(template: HTMLTemplateElement): void {
        const element = template.content.firstElementChild?.cloneNode(true);
        if (element instanceof HTMLElement) {
            this.add(MessageCard.adopt(element));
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
        this.region.dataset.minoToastsUsed = '';
        this.place.show();
        if (this.isFading) {
            this.waiting.push(card);

            return;
        }

        const same = this.cards.find(
            ({ isError, text, undoKeys }) =>
                text === card.text &&
                isError === card.isError &&
                undoKeys.join() === card.undoKeys.join(),
        );
        if (same) {
            this.forget(same);
            this.pile.remove(same.element);
        }

        this.cards.unshift(card);
        const isAlone = this.cards.length === 1;
        this.pile.add(card);
        this.sizes.observe(card.body);
        this.arrange();
        if (this.place.stand(isAlone) && isAlone) {
            this.pile.dropLeaving();
        }
        this.arrange();
        this.speak(card);
        if (this.cards.length > MOST_CARDS) {
            const older = this.cards.slice(1).reverse();
            const surplus =
                older.find(({ mayLeave }) => mayLeave) ??
                older.find(({ isError }) => !isError);
            if (surplus) {
                this.close(surplus);
            }
        }
    }

    private fadeAway(confirmationsToo: boolean): void {
        this.isFading = true;
        this.leaving = confirmationsToo
            ? this.cards.filter(({ onlyConfirms }) => onlyConfirms)
            : [];
        this.region.inert = true;
        this.time();
        const { opacity } = getComputedStyle(this.region);
        this.fading?.cancel();
        this.region.style.opacity = '0';
        if (window.matchMedia(MOTION_QUERY).matches) {
            this.fading = this.region.animate(
                { opacity: [opacity, '0'] },
                FADE.away,
            );
        }
        window.setTimeout(() => this.comeBack(), FADE.away.duration);
    }

    private comeBack(): void {
        this.place.hide();
        this.silence();
        this.leaving
            .filter((card) => this.cards.includes(card))
            .forEach((card) => {
                this.forget(card);
                this.pile.remove(card.element);
            });
        this.leaving = [];
        this.isFading = false;
        this.isOpen = false;
        this.isPointedAt = false;
        this.hasFocus = false;
        this.region.inert = false;
        this.region.style.opacity = '';
        this.pile.finishSwap();
        this.pile.dropLeaving();
        if (this.cards.length > 0) {
            this.pile.withoutMotion(() => {
                this.place.show();
                this.arrange();
                this.place.comeBack();
                this.arrange();
            });
            if (window.matchMedia(MOTION_QUERY).matches) {
                this.fading = this.region.animate(
                    { opacity: [0, 1] },
                    FADE.back,
                );
            }
        } else {
            this.count.hidden = true;
        }
        this.waiting.splice(0).forEach((card) => this.add(card));
    }

    private silence(): void {
        this.region
            .querySelectorAll(
                `${StackSelector.Polite}, ${StackSelector.Urgent}`,
            )
            .forEach((voice) => {
                voice.textContent = '';
            });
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

    private close(card: MessageCard, side?: number): void {
        const position = this.cards.indexOf(card);
        if (position < 0) {
            return;
        }

        const isFocused =
            this.hasFocus && card.element.contains(document.activeElement);
        this.forget(card);
        const duration = this.pile.leave(card.element, side);
        window.setTimeout(() => {
            if (this.cards.length === 0 && !this.isFading) {
                this.place.hide();
            }
        }, duration);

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

    private swipe(element: HTMLElement, side: number): void {
        const card = this.cards.find((one) => one.element === element);
        if (card) {
            this.close(card, side);
        }
    }

    private fan(isOpen: boolean): void {
        const opens = isOpen && this.cards.length > 1;
        if (opens !== this.isOpen) {
            this.pile.finishSwap();
        }
        this.isOpen = opens;
        this.arrange();
    }

    private arrange(): void {
        const [front] = this.cards;
        this.count.hidden = this.cards.length < 2;
        if (!front) {
            return;
        }

        const { closedHeight } = this.pile;
        this.pile.arrange(this.cards, this.isOpen, this.place.room);
        if (closedHeight !== this.pile.closedHeight) {
            this.place.plan();
        }
        this.label();
        if (this.pile.isSwapping) {
            return;
        }
        front.isSeen = true;
        this.cards.forEach((card) => {
            card.isSeen ||= this.isOpen;
        });

        this.region.style.setProperty(
            '--toasts-height',
            `${this.pile.height}px`,
        );
        this.region.classList.toggle(
            LIGHT_CLASS,
            front.isError && !this.isOpen,
        );
        this.fit();
        this.time();
    }

    private label(): void {
        const { minoToastsLess, minoToastsMore } = this.region.dataset;
        const amount = String(this.cards.length);
        changeText(this.count, amount);
        this.count.setAttribute('aria-expanded', String(this.isOpen));
        this.count.setAttribute(
            'aria-label',
            this.isOpen
                ? (minoToastsLess ?? '')
                : (minoToastsMore ?? '').replace('%d', amount),
        );
    }

    private fit(): void {
        const scrolls = this.isOpen && this.pile.height > this.place.height;
        if (scrolls !== this.region.classList.contains(SCROLLS_CLASS)) {
            this.region.classList.toggle(SCROLLS_CLASS, scrolls);
            this.scroller.scrollTop = this.scroller.scrollHeight;
        }
    }

    private time(): void {
        const isHeld =
            this.isFading ||
            this.isOpen ||
            this.isPointedAt ||
            this.hasFocus ||
            document.hidden;
        this.cards.forEach((card) => {
            if (isHeld) {
                card.hold();
            } else {
                card.run(() => this.close(card));
            }
        });
    }

    private listen(): void {
        this.region.addEventListener('pointerenter', ({ pointerType }) => {
            if (pointerType === 'mouse') {
                window.clearTimeout(this.closing);
                this.isPointedAt = true;
                this.fan(true);
            }
        });
        this.region.addEventListener('pointerleave', ({ pointerType }) => {
            if (pointerType === 'mouse') {
                this.isPointedAt = false;
                this.closing = window.setTimeout(
                    () => this.fan(this.hasFocus),
                    CLOSE_FAN_MS,
                );
            }
        });
        this.region.addEventListener('focusin', ({ relatedTarget, target }) => {
            if (
                relatedTarget instanceof HTMLElement &&
                !this.region.contains(relatedTarget)
            ) {
                this.cameFrom = relatedTarget;
            }
            this.hasFocus =
                target instanceof Element && target.matches(':focus-visible');
            if (this.hasFocus) {
                this.fan(true);
            }
        });
        this.region.addEventListener('focusout', ({ relatedTarget }) => {
            if (
                relatedTarget instanceof Node &&
                !this.region.contains(relatedTarget)
            ) {
                this.hasFocus = false;
                this.fan(this.isPointedAt);
            }
        });
        this.region.addEventListener('click', ({ target }) => {
            if (target instanceof Element) {
                this.click(target);
            }
        });
        this.region.addEventListener('keydown', (event) => {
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
                    !this.region.contains(target)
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
        if (this.pile.isSwapping) {
            return;
        }
        const card = this.cards.find(({ element }) => element.contains(target));
        if (card?.closes(target)) {
            this.close(card);
        } else if (card?.undoes(target)) {
            holdPress()();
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
