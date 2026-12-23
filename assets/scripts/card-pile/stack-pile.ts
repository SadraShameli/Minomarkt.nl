import type { Room } from './room';

import { Pile } from './pile';
import { PiledCard } from './piled-card';
import { followFinger, isSwiped, onSwipe } from './swipe';
import { CLOSE, DELAY, PACE, PILE, WORDS } from './values';

export interface StackedCard {
    body: HTMLElement;
    element: HTMLElement;
}

interface Swap {
    card: PiledCard;
    side: number;
    timer: number;
}

const TO_THE_LEFT = -1;
const DEEPEST = PILE.behind.length;

export class StackPile extends Pile {
    private readonly piled = new Map<HTMLElement, PiledCard>();

    private front = 0;

    private fullHeight = 0;

    private isOpen = false;

    private isStepping = false;

    private isStill = false;

    private swap: null | Swap = null;

    public constructor(
        host: HTMLElement,
        canSwipe: (face: HTMLElement) => boolean,
        onSwiped: (face: HTMLElement, side: number) => void,
        private readonly onSwapped: () => void,
    ) {
        super(host, 'stack');
        onSwipe(this.element, {
            drag: (face, distance) =>
                this.cardOf(face)?.words?.hold(followFinger(distance)),
            finds: (target) =>
                [...this.piled.keys()].find(
                    (face) => face.contains(target) && canSwipe(face),
                ) ?? null,
            release: (face, distance, speed) => {
                const card = this.cardOf(face);
                if (
                    card &&
                    isSwiped(distance, speed, this.element.offsetWidth)
                ) {
                    onSwiped(card.face, Math.sign(distance));
                } else {
                    card?.words?.settle(this.isAnimated);
                }
            },
        });
    }

    protected override get isAnimated(): boolean {
        return !this.isStill && super.isAnimated;
    }

    public get frontHeight(): number {
        return this.front;
    }

    public get height(): number {
        return this.fullHeight;
    }

    public get closedHeight(): number {
        return (
            this.front +
            Math.max(
                0,
                ...this.above.slice(0, Math.max(0, this.piled.size - 1)),
            )
        );
    }

    public get isSwapping(): boolean {
        return this.swap !== null;
    }

    public add({ body, element }: StackedCard): void {
        this.finishSwap();
        const covers = this.piled.size > 0;
        const card = this.wrap(element, body);
        this.piled.set(element, card);
        if (this.isOpen) {
            card.jump('fanned', 1);
        }
        if (!this.isAnimated) {
            return;
        }
        card.fold(covers);
        this.whenPainted(() => {
            card.land(this.pace(PACE.appear));
            card.draw(this.shape);
        });
    }

    public withoutMotion(run: () => void): void {
        this.isStill = true;
        run();
        this.isStill = false;
    }

    public dropLeaving(): void {
        const kept = new Set<Element>(
            [...this.piled.values()].map(({ element }) => element),
        );
        [...this.cards.children]
            .filter((card) => !kept.has(card))
            .forEach((card) => card.remove());
    }

    public remove(face: HTMLElement): void {
        this.piled.get(face)?.element.remove();
        this.piled.delete(face);
    }

    public leave(face: HTMLElement, side = TO_THE_LEFT): number {
        this.finishSwap();
        const card = this.piled.get(face);
        if (!card || !this.isAnimated) {
            this.remove(face);

            return 0;
        }
        this.piled.delete(face);
        face.inert = true;
        if (this.piled.size === 0) {
            card.element.animate(
                { opacity: [1, 0], translate: ['0 0', `0 ${CLOSE.below}px`] },
                CLOSE.timing,
            );
            window.setTimeout(
                () => card.element.remove(),
                CLOSE.timing.duration,
            );

            return CLOSE.timing.duration;
        }

        const isRead = this.isOpen || card.place === 0;
        if (isRead && card.words) {
            card.words.leave(side);
            card.words.element.style.opacity = '0';
        }
        const wait = isRead ? WORDS.into.delay : 0;
        this.swap = {
            card,
            side,
            timer: window.setTimeout(() => this.finishSwap(), wait),
        };

        return wait + PACE.leave.duration;
    }

    public finishSwap(): void {
        if (!this.swap) {
            return;
        }
        const { card, side, timer } = this.swap;
        window.clearTimeout(timer);
        this.swap = null;
        this.isStepping = !this.isOpen;
        const count = this.piled.size;
        const last = [...this.piled.values()].find(
            ({ place }) => place === count,
        );
        if (!this.isOpen && last && count <= DEEPEST) {
            this.thin(last, count);
        }
        this.fade(
            card,
            this.isOpen || card.place < count ? PACE.leave : PACE.thin,
        );
        this.onSwapped();
        if (!this.isOpen && card.place === 0) {
            [...this.piled.values()]
                .find(({ place }) => place === 0)
                ?.words?.arrive(side, 0);
        }
        this.isStepping = false;
    }

    public arrange(
        cards: readonly StackedCard[],
        isOpen: boolean,
        room: Room,
    ): void {
        cards.forEach(({ element }, index) => {
            element.inert = !isOpen && index > 0;
        });
        if (this.swap) {
            return;
        }

        const heights = cards.map(({ body }) => body.offsetHeight);
        const width = this.element.offsetWidth;
        const opens = isOpen && !this.isOpen;
        this.isOpen = isOpen;
        this.front = heights[0] ?? 0;
        this.fit(width, this.front, {
            ...room,
            above: room.above - this.front,
        });

        let lift = 0;
        cards.forEach(({ element }, index) => {
            const card = this.piled.get(element);
            const height = heights[index] ?? 0;
            if (!card) {
                return;
            }
            card.placeAt(index, cards.length);
            card.resize(isOpen ? height : this.front, this.isAnimated);
            if (this.isStepping && card.place !== index) {
                card.jump('position', index);
            } else {
                card.steer('position', index, this.pace(PACE.come));
            }
            if (opens) {
                card.jump('lift', lift);
            }
            card.steer(
                'fanned',
                isOpen ? 1 : 0,
                this.pace(PACE.fan),
                isOpen ? DELAY.fanNext * index : 0,
            );
            card.steer('lift', lift, this.pace(PACE.fan));
            card.draw(this.shape);
            lift += height + PILE.fan.gap;
        });
        this.fullHeight = isOpen ? lift - PILE.fan.gap : this.front;
        this.element.style.height = `${this.fullHeight}px`;
    }

    private cardOf(face: Element): PiledCard | undefined {
        return face instanceof HTMLElement ? this.piled.get(face) : undefined;
    }

    private fade(card: PiledCard, pace: typeof PACE.leave): void {
        card.steer('gone', 1, pace);
        card.draw(this.shape);
        window.setTimeout(() => card.element.remove(), pace.duration);
    }

    private thin({ face }: PiledCard, place: number): void {
        const copy = document.createElement('div');
        copy.className = face.className;
        copy.setAttribute('aria-hidden', 'true');
        const layer = this.wrap(copy);
        layer.jump('position', place);
        layer.resize(this.front, false);
        this.fade(layer, PACE.thin);
    }
}
