import { expect, type Page } from '@playwright/test';

import type { Hand, Point } from './hand.ts';

const CARD = 'li[data-mino-enter="card"][data-mino-entered="waiting"]';
const BUTTON = 'button[data-mino-quick-view]';
const SLOWER = 0.25;
const PRESS = 400;
const STILL_TO_GO = 24;

interface Sliding extends Point {
    distance: number;
}

export class SlidingCards {
    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {}

    public async pressOnTheWay(): Promise<void> {
        const card = this.page
            .locator(CARD)
            .filter({ has: this.page.locator(BUTTON) })
            .first();
        await expect(card, 'a card still has to slide in').toBeAttached();
        const { distance, ...place } = await card.evaluate(
            (element, { button, slower }) =>
                new Promise<Sliding>((resolve) => {
                    const look = (): void => {
                        const slide = element
                            .getAnimations()
                            .find(
                                ({ effect }) =>
                                    (effect?.getComputedTiming().progress ??
                                        0) > 0,
                            );
                        const target = element.querySelector(button);
                        if (!slide || !target) {
                            requestAnimationFrame(look);

                            return;
                        }
                        slide.updatePlaybackRate(slower);
                        const { height, left, top, width } =
                            target.getBoundingClientRect();
                        resolve({
                            distance: new DOMMatrixReadOnly(
                                getComputedStyle(element).transform,
                            ).m42,
                            x: left + width / 2,
                            y: top + height / 2,
                        });
                    };
                    element.scrollIntoView({
                        behavior: 'instant',
                        block: 'center',
                    });
                    look();
                }),
            { button: BUTTON, slower: SLOWER },
        );
        expect(distance, 'the card is still on its way').toBeGreaterThan(
            STILL_TO_GO,
        );
        await this.hand.tapAt(place, PRESS);
    }
}
