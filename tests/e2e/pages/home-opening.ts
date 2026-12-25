import { expect, type Locator, type Page } from '@playwright/test';

import type { Hand, Point } from './hand.ts';

const DRAW = 180;

export class HomeOpening {
    public readonly active: Locator;

    public readonly categories: Locator;

    public readonly dots: Locator;

    public readonly next: Locator;

    public readonly previous: Locator;

    public readonly stage: Locator;

    private readonly runway: Locator;

    public constructor(
        private readonly page: Page,
        private readonly hand: Hand,
    ) {
        this.active = page.locator('.mino-dish.is-active');
        this.categories = page.locator('[data-mino-dish-category]');
        this.dots = page.locator('[data-mino-dish-dot]');
        this.next = page.locator('[data-mino-dishes] [data-mino-step="next"]');
        this.previous = page.locator(
            '[data-mino-dishes] [data-mino-step="previous"]',
        );
        this.runway = page.locator('[data-mino-dish-runway]');
        this.stage = page.locator('[data-mino-dish-stage]');
    }

    public async shows(number: number): Promise<void> {
        await expect(
            this.page.locator('[data-mino-dish-number]'),
            `dish ${number} is shown`,
        ).toHaveText(String(number));
        await expect(this.dots.nth(number - 1)).toHaveAttribute(
            'aria-current',
            'true',
        );
        await expect(this.active).toHaveCount(1);
        const name = await this.dots.nth(number - 1).getAttribute('aria-label');
        await expect(
            this.active.getByRole('link', { name: name ?? '' }),
        ).toHaveCount(1);
    }

    public async count(): Promise<number> {
        return this.dots.count();
    }

    public async scrollTo(number: number): Promise<void> {
        const steps = (await this.count()) - 0.5;
        await this.runway.evaluate(
            (runway, share) =>
                window.scrollTo({
                    behavior: 'instant',
                    top: (runway as HTMLElement).offsetHeight * share,
                }),
            (number - 1) / steps,
        );
    }

    public async scrollPast(): Promise<void> {
        await this.runway.evaluate((runway) =>
            window.scrollTo({
                behavior: 'instant',
                top: (runway as HTMLElement).offsetHeight + innerHeight,
            }),
        );
    }

    public async holdsTheScreen(): Promise<void> {
        await expect
            .poll(async () => (await this.stage.boundingBox())?.y)
            .toBeGreaterThanOrEqual(0);
    }

    public async swipe(direction: -1 | 1): Promise<void> {
        const box = await this.stage.boundingBox();
        if (!box) {
            throw new Error('The opening of the homepage is not on screen.');
        }
        const from: Point = {
            x: box.x + box.width / 2 - (direction * DRAW) / 2,
            y: box.y + box.height * 0.45,
        };
        await this.hand.swipe(from, { ...from, x: from.x + direction * DRAW });
    }

    public async arrowTops(): Promise<number[]> {
        const boxes = await Promise.all([
            this.previous.boundingBox(),
            this.next.boundingBox(),
        ]);

        return boxes.map((box) => Math.round(box?.y ?? -1));
    }

    public async hiddenText(): Promise<number> {
        return this.active
            .locator('.mino-dish__text')
            .evaluate((text) =>
                Math.max(0, text.scrollHeight - text.clientHeight - 1),
            );
    }

    public async spaceAbove(bar: Locator): Promise<number> {
        const [order, below] = await Promise.all([
            this.active.locator('.mino-dish__order').boundingBox(),
            bar.boundingBox(),
        ]);
        if (!order || !below) {
            throw new Error('The dish has no price or there is no bar.');
        }

        return below.y - (order.y + order.height);
    }

    public async spaceAbovePrice(): Promise<number> {
        const [about, price] = await Promise.all([
            this.active.locator('.mino-dish__about').boundingBox(),
            this.active.locator('.mino-dish__order').boundingBox(),
        ]);
        if (!about || !price) {
            throw new Error('The dish has no text or no price.');
        }

        return price.y - (about.y + about.height);
    }
}
