import { MOTION_QUERY } from '~/scripts/utils';

import type { Lean } from './fit';
import type { PileShape } from './pose';
import type { Room } from './room';
import type { Pace } from './timing';

import { fitPile } from './fit';
import { PiledCard } from './piled-card';
import { PILE } from './values';

enum PileClass {
    Cards = 'mino-card-pile__cards',
    Pile = 'mino-card-pile',
    Reach = 'mino-card-pile__reach',
}

const NO_LEAN: Lean = { down: 0, left: 0, right: 0, up: 0 };

function block(name: PileClass): HTMLElement {
    const element = document.createElement('div');
    element.className = name;

    return element;
}

export abstract class Pile {
    protected readonly cards = block(PileClass.Cards);

    protected readonly element = block(PileClass.Pile);

    protected above: readonly number[] = [];

    protected lean = NO_LEAN;

    protected shape: PileShape = { shifts: [], strength: 1 };

    private fitted = '';

    protected constructor(host: HTMLElement, kind: string) {
        this.element.classList.add(`${PileClass.Pile}--${kind}`);
        this.element.style.perspective = `${PILE.distance}px`;
        this.element.append(block(PileClass.Reach), this.cards);
        host.append(this.element);
    }

    protected wrap(face: HTMLElement, content?: HTMLElement): PiledCard {
        const card = new PiledCard(face, content);
        this.cards.append(card.element);

        return card;
    }

    protected get isAnimated(): boolean {
        return window.matchMedia(MOTION_QUERY).matches;
    }

    protected pace(pace: Pace): null | Pace {
        return this.isAnimated ? pace : null;
    }

    protected fit(width: number, height: number, room: Room): void {
        const key = [width, height, ...Object.values(room)]
            .map(Math.round)
            .join();
        if (width === 0 || key === this.fitted) {
            return;
        }
        this.fitted = key;
        const radius = parseFloat(
            getComputedStyle(this.element).getPropertyValue('--pile-radius'),
        );
        const { above, lean, shape } = fitPile({ height, radius, width }, room);
        this.above = above;
        this.lean = lean;
        this.shape = shape;
        this.element.style.setProperty(
            '--pile-above',
            `${Math.ceil(Math.max(0, ...above))}px`,
        );
        this.element.style.perspectiveOrigin = `50% calc(100% - ${height / 2}px)`;
    }

    protected whenPainted(run: () => void): void {
        window.requestAnimationFrame(() => window.requestAnimationFrame(run));
    }
}
