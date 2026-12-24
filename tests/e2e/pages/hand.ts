import { expect, type Locator, type Page } from '@playwright/test';

export interface Point {
    x: number;
    y: number;
}

const SWIPE_STEPS = 10;
const ARRIVING =
    'xpath=ancestor-or-self::*[@data-mino-entered="waiting" or @data-mino-entered="opening"]';

export class Hand {
    public constructor(
        private readonly page: Page,
        public readonly isTouch: boolean,
    ) {}

    public async press(target: Locator): Promise<void> {
        await target.scrollIntoViewIfNeeded();
        await expect(target.locator(ARRIVING)).toHaveCount(0);
        await (this.isTouch ? target.tap() : target.click());
    }

    public async swipe(from: Point, to: Point): Promise<void> {
        const session = await this.page.context().newCDPSession(this.page);
        const touch = (type: string, touchPoints: Point[]): Promise<unknown> =>
            session.send('Input.dispatchTouchEvent', {
                touchPoints,
                type: type as 'touchEnd' | 'touchMove' | 'touchStart',
            });
        await touch('touchStart', [from]);
        for (let step = 1; step <= SWIPE_STEPS; step++) {
            const share = step / SWIPE_STEPS;
            await touch('touchMove', [
                {
                    x: from.x + (to.x - from.x) * share,
                    y: from.y + (to.y - from.y) * share,
                },
            ]);
        }
        await touch('touchEnd', []);
        await session.detach();
    }
}
