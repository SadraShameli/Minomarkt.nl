import type { Room } from './room';

import { Pile } from './pile';
import { PiledCard } from './piled-card';
import { followFinger, isSwiped, onSwipe } from './swipe';
import { DELAY, PACE, PILE } from './values';

export interface StackedCard {
    body: HTMLElement;
    element: HTMLElement;
}

const TO_THE_LEFT = -1;

export class StackPile extends Pile {
    private readonly piled = new Map<HTMLElement, PiledCard>();

    private front = 0;

    private fullHeight = 0;

    private isOpen = false;

    public constructor(
        host: HTMLElement,
        canSwipe: (face: HTMLElement) => boolean,
        onSwiped: (face: HTMLElement, side: number) => void,
    ) {
        super(host, 'stack');
        onSwipe(this.element, {
            drag: (face, distance) => {
                const card = this.cardOf(face);
                card?.jump('slid', followFinger(distance));
                card?.draw(this.shape);
            },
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
                    card?.steer('slid', 0, this.pace(PACE.come));
                    card?.draw(this.shape);
                }
            },
        });
    }

    public get height(): number {
        return this.fullHeight;
    }

    public add({ body, element }: StackedCard): void {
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

    public remove(face: HTMLElement): void {
        this.piled.get(face)?.element.remove();
        this.piled.delete(face);
    }

    public leave(face: HTMLElement, side = TO_THE_LEFT): number {
        const card = this.piled.get(face);
        if (!card || !this.isAnimated) {
            this.remove(face);

            return 0;
        }
        this.piled.delete(face);
        face.inert = true;
        card.steer('gone', 1, PACE.leave);
        card.steer('slid', side * PILE.leaving.slide, PACE.leave);
        card.draw(this.shape);
        window.setTimeout(() => card.element.remove(), PACE.leave.duration);

        return PACE.leave.duration;
    }

    public arrange(
        cards: readonly StackedCard[],
        isOpen: boolean,
        room: Room,
        follows: boolean,
    ): void {
        const heights = cards.map(({ body }) => body.offsetHeight);
        const width = this.element.offsetWidth;
        const opens = isOpen && !this.isOpen;
        const delay = follows ? DELAY.follow : 0;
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
            card.steer('position', index, this.pace(PACE.come), delay);
            if (opens) {
                card.jump('lift', lift);
            }
            card.steer(
                'fanned',
                isOpen ? 1 : 0,
                this.pace(PACE.fan),
                isOpen ? DELAY.fanNext * index : 0,
            );
            card.steer('lift', lift, this.pace(PACE.fan), delay);
            element.inert = !isOpen && index > 0;
            card.draw(this.shape);
            lift += height + PILE.fan.gap;
        });
        this.fullHeight = isOpen ? lift - PILE.fan.gap : this.front;
        this.element.style.height = `${this.fullHeight}px`;
    }

    private cardOf(face: Element): PiledCard | undefined {
        return face instanceof HTMLElement ? this.piled.get(face) : undefined;
    }
}
