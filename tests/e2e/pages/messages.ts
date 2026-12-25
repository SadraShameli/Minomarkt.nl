import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand } from './hand.ts';

interface Frame {
    barTop: number | null;
    cardBottom: number;
    left: number;
    opacity: number;
    pileBottom: number;
}

declare global {
    interface Window {
        e2eMessageFrames?: Frame[];
    }
}

const STILL = 1;
const FULL = 0.98;
const HARDLY = 0.1;

export class Messages {
    public readonly cards: Locator;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {
        this.cards = page.locator('[data-mino-toasts-stack] [data-mino-toast]');
    }

    public async undo(): Promise<void> {
        const button = this.cards.locator('[data-mino-toast-undo]');
        await expect(button).toBeVisible();
        await this.hand.press(button);
    }

    public async inFront(text: string): Promise<void> {
        await this.cards.filter({ hasText: text }).click({ trial: true });
    }

    public async film(): Promise<void> {
        await this.page.evaluate(() => {
            const frames: Frame[] = (window.e2eMessageFrames = []);
            const look = (): void => {
                const region =
                    document.querySelector<HTMLElement>('[data-mino-toasts]');
                const pile = region?.querySelector<HTMLElement>(
                    '[data-mino-toasts-stack] > *',
                );
                const card =
                    pile?.querySelector<HTMLElement>('[data-mino-toast]');
                if (region && pile && card && card.offsetHeight > 0) {
                    const bar = document.querySelector<HTMLElement>(
                        '[data-mino-order-bar]',
                    );
                    const isBarShown =
                        bar !== null &&
                        bar.offsetWidth > 0 &&
                        getComputedStyle(bar).visibility === 'visible';
                    const { bottom, left } = pile.getBoundingClientRect();
                    frames.push({
                        barTop: isBarShown
                            ? bar.getBoundingClientRect().top
                            : null,
                        cardBottom: card.getBoundingClientRect().bottom,
                        left,
                        opacity:
                            Number(getComputedStyle(region).opacity) *
                            Number(getComputedStyle(card).opacity),
                        pileBottom: bottom,
                    });
                }
                requestAnimationFrame(look);
            };
            look();
        });
    }

    public async stoodStill(): Promise<void> {
        await expect
            .poll(
                async () =>
                    (await this.seen()).some(({ opacity }) => opacity >= FULL),
                { message: 'the message has come in completely' },
            )
            .toBe(true);
        const frames = await this.seen();
        const last = frames.findLast(({ opacity }) => opacity >= FULL);
        const moved = frames.filter(
            ({ left, pileBottom }) =>
                !last ||
                Math.abs(pileBottom - last.pileBottom) > STILL ||
                Math.abs(left - last.left) > STILL,
        );
        expect(
            moved,
            'the message stands in its final place from its first frame',
        ).toEqual([]);
    }

    public async stoodClearOfTheBar(): Promise<void> {
        const covered = (await this.seen()).filter(
            ({ barTop, cardBottom, opacity }) =>
                barTop !== null && opacity > HARDLY && cardBottom > barTop,
        );
        expect(covered, 'the message never touches the bar').toEqual([]);
    }

    public async isShown(): Promise<void> {
        await expect(this.cards.first(), 'a message is shown').toBeVisible();
    }

    public async hasSettled(): Promise<void> {
        await this.isShown();
        await expect
            .poll(() =>
                this.page
                    .locator('[data-mino-toasts]')
                    .evaluate((region) => getComputedStyle(region).translate),
            )
            .toBe('none');
    }

    public async areGone(): Promise<void> {
        await expect(this.cards, 'no message is left').toHaveCount(0);
    }

    private async seen(): Promise<Frame[]> {
        const frames = await this.page.evaluate(
            () => window.e2eMessageFrames ?? [],
        );
        expect(frames.length, 'a message was filmed').toBeGreaterThan(0);

        return frames;
    }
}
