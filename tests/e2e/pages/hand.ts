import { expect, type Locator, type Page } from '@playwright/test';

import { RunNotes } from '../server/run-notes.ts';

export interface Point {
    x: number;
    y: number;
}

type TouchType = 'touchEnd' | 'touchMove' | 'touchStart';

const SWIPE_STEPS = 10;
const PATIENCE = 12_000;
const ONE_TRY = 3000;
const FROZEN = 1500;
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
            await this.wakeBrowser();
            await target.scrollIntoViewIfNeeded({ timeout: ONE_TRY });
            await this.isAtRest(target);
        }).toPass({ timeout: PATIENCE });
        await (this.isTouch ? target.tap() : target.click());
    }

    private async wakeBrowser(): Promise<void> {
        const isDrawing = await this.page.evaluate(
            (patience) =>
                new Promise<boolean>((resolve) => {
                    requestAnimationFrame(() => resolve(true));
                    window.setTimeout(() => resolve(false), patience);
                }),
            FROZEN,
        );
        if (!isDrawing) {
            await this.page.screenshot();
            RunNotes.browserFroze(FROZEN);
        }
    }

    private async isAtRest(target: Locator): Promise<void> {
        await expect
            .poll(
                () =>
                    target.evaluate((element, onTheWay) => {
                        const moving: string[] = [];
                        let part: Element | null = element;
                        while (part) {
                            const name = `${part.tagName} ${part.className}`;
                            const state =
                                part.getAttribute('data-mino-entered');
                            if (state !== null && onTheWay.includes(state)) {
                                moving.push(`${name} is ${state}`);
                            }
                            for (const animation of part.getAnimations()) {
                                const { effect, playState } = animation;
                                if (
                                    playState === 'running' &&
                                    effect?.getTiming().iterations !== Infinity
                                ) {
                                    moving.push(
                                        `${name} plays ${animation.constructor.name} at ${String(animation.currentTime)}`,
                                    );
                                }
                            }
                            part = part.parentElement;
                        }

                        return moving;
                    }, STATES_ON_THE_WAY),
                {
                    message: 'the button stands still',
                    timeout: ONE_TRY,
                },
            )
            .toEqual([]);
    }

    public async tapAt(point: Point, milliseconds: number): Promise<void> {
        const session = await this.page.context().newCDPSession(this.page);
        await session.send('Input.dispatchTouchEvent', {
            touchPoints: [point],
            type: 'touchStart',
        });
        await this.page.waitForTimeout(milliseconds);
        await session.send('Input.dispatchTouchEvent', {
            touchPoints: [],
            type: 'touchEnd',
        });
        await session.detach();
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
