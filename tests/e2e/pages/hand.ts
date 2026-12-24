import { expect, type Locator, type Page } from '@playwright/test';

export interface Point {
    x: number;
    y: number;
}

type TouchType = 'touchEnd' | 'touchMove' | 'touchStart';

const SWIPE_STEPS = 10;
const PATIENCE = 12_000;
const ROLLING_ON = 150;
const NO_SCREEN = { height: 0, width: 0 } as const;
const STATES_ON_THE_WAY = ['opening', 'waiting'];

export class Hand {
    public constructor(
        private readonly page: Page,
        public readonly isTouch: boolean,
    ) {}

    public async press(target: Locator): Promise<void> {
        await expect(async () => {
            await target.scrollIntoViewIfNeeded({ timeout: PATIENCE });
            await this.isAtRest(target);
        }).toPass({ timeout: PATIENCE });
        await (this.isTouch ? target.tap() : target.click());
    }

    private async isAtRest(target: Locator): Promise<void> {
        await expect
            .poll(
                () =>
                    target.evaluate((element, onTheWay) => {
                        const parts: HTMLElement[] = [];
                        let part: HTMLElement | null = element as HTMLElement;
                        while (part) {
                            parts.push(part);
                            part = part.parentElement;
                        }

                        return parts.every(
                            (one) =>
                                !onTheWay.includes(
                                    one.dataset.minoEntered ?? '',
                                ) &&
                                one
                                    .getAnimations()
                                    .every(
                                        ({ effect, playState }) =>
                                            playState !== 'running' ||
                                            effect?.getTiming().iterations ===
                                                Infinity,
                                    ),
                        );
                    }, STATES_ON_THE_WAY),
                { message: 'the button stands still' },
            )
            .toBe(true);
    }

    public async swipe(from: Point, to: Point): Promise<void> {
        const session = await this.page.context().newCDPSession(this.page);
        const touch = (
            type: TouchType,
            touchPoints: Point[],
        ): Promise<unknown> =>
            session.send('Input.dispatchTouchEvent', {
                touchPoints,
                type,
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

    public async scrollToFooter(): Promise<void> {
        const { height, width } = this.page.viewportSize() ?? NO_SCREEN;
        const footer = this.page.locator('.mino-footer');
        await expect(async () => {
            await this.swipe(
                { x: width / 2, y: height * 0.8 },
                { x: width / 2, y: height * 0.1 },
            );
            const place = await footer.boundingBox();
            expect(place?.y).toBeLessThan(height / 2);
        }).toPass();
    }

    public async scrollToTop(): Promise<void> {
        await expect(async () => {
            await this.page.evaluate(() =>
                scrollTo({ behavior: 'instant', top: 0 }),
            );
            await this.page.waitForTimeout(ROLLING_ON);
            expect(await this.page.evaluate(() => scrollY)).toBe(0);
        }).toPass();
    }
}
