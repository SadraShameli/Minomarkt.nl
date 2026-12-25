import { expect, type Locator, type Page } from '@playwright/test';

interface BarKind {
    bar: string;
    comesBack: boolean;
    footerEdge: number;
    rivals: string;
}

interface Misstep {
    expected: string;
    y: number;
}

export const Bar = {
    Cart: {
        bar: '[data-mino-cart-bar]',
        comesBack: false,
        footerEdge: 50,
        rivals: '[data-mino-cart-checkout]',
    },
    Order: {
        bar: '[data-mino-order-bar]',
        comesBack: true,
        footerEdge: 50,
        rivals: '[data-mino-bar-rival], main form[data-mino-form-check], .mino-package-receipt, .mino-review-form',
    },
} as const satisfies Record<string, BarKind>;

const STEP = 260;
const PATIENCE = 2500;
const BORDER = 60;
const FADED = 450;
const REST = 220;
const REST_EVERY = 2;
const READING_STEP = 130;
const ON_THE_WAY = 110;
const INSIDE = 4;
const GRID = 14;
const RIVAL_EDGE = 0.35;
const WHOLE_SCREEN = 1;
const OPERATED =
    'button, input, select, textarea, summary, label, .mino-action, [data-mino-list-choice], [data-mino-bar-clear]';

export class BottomBar {
    public readonly root: Locator;

    public constructor(
        private readonly page: Page,
        private readonly kind: BarKind,
    ) {
        this.root = page.locator(kind.bar);
    }

    public async stands(): Promise<void> {
        await this.staysFor(FADED);
    }

    public async isAway(): Promise<void> {
        await expect(this.root, 'the bottom bar steps aside').toBeHidden();
    }

    public async staysFor(milliseconds: number): Promise<void> {
        await expect(this.root, 'the bottom bar is there').toBeVisible();
        await expect(this.root).toHaveCSS('opacity', '1');
        await expect(this.root).toBeInViewport({ ratio: 1 });
        const missing = await this.root.evaluate(
            (bar, duration) =>
                new Promise<number>((resolve) => {
                    const start = performance.now();
                    let frames = 0;
                    const look = (now: number): void => {
                        const { opacity, visibility } = getComputedStyle(bar);
                        if (visibility !== 'visible' || opacity !== '1') {
                            frames++;
                        }
                        if (now - start < duration) {
                            requestAnimationFrame(look);
                        } else {
                            resolve(frames);
                        }
                    };
                    requestAnimationFrame(look);
                }),
            milliseconds,
        );
        expect(missing, 'the bar stays without scrolling').toBe(0);
    }

    public async isRightAllTheWay(): Promise<void> {
        const missteps = await this.page.evaluate(
            async ({
                BORDER,
                FADED,
                kind,
                PATIENCE,
                RIVAL_EDGE,
                STEP,
                WHOLE_SCREEN,
            }) => {
                const bar = document.querySelector<HTMLElement>(kind.bar);
                const footer =
                    document.querySelector<HTMLElement>('.mino-footer');
                if (!bar || !footer) {
                    return [{ expected: 'a bar and a footer', y: 0 }];
                }
                const frame = (): Promise<number> =>
                    new Promise(requestAnimationFrame);
                const isShown = (): boolean => {
                    const { opacity, visibility } = getComputedStyle(bar);

                    return (
                        bar.offsetWidth > 0 &&
                        visibility === 'visible' &&
                        Number(opacity) > 0.95
                    );
                };
                const isGone = (): boolean =>
                    bar.offsetWidth === 0 ||
                    getComputedStyle(bar).visibility === 'hidden';
                const isRivalAway = (rival: Element): boolean => {
                    const { bottom } = rival.getBoundingClientRect();
                    const end = footer.getBoundingClientRect().top;

                    return (
                        kind.comesBack &&
                        bottom < innerHeight * RIVAL_EDGE &&
                        end + kind.footerEdge - bottom >=
                            innerHeight * (WHOLE_SCREEN + 1 - RIVAL_EDGE)
                    );
                };
                const isDone = (border: number): boolean =>
                    footer.getBoundingClientRect().top <
                        innerHeight - kind.footerEdge - border ||
                    [...document.querySelectorAll(kind.rivals)].some(
                        (rival) => {
                            const { height, top } =
                                rival.getBoundingClientRect();

                            return (
                                height > 0 &&
                                top < innerHeight - border &&
                                !isRivalAway(rival)
                            );
                        },
                    );
                const isComingBack = (): boolean =>
                    kind.comesBack &&
                    [...document.querySelectorAll(kind.rivals)].some(
                        (rival) => {
                            const { bottom, height } =
                                rival.getBoundingClientRect();

                            return (
                                height > 0 &&
                                Math.abs(bottom - innerHeight * RIVAL_EDGE) <
                                    BORDER
                            );
                        },
                    );
                const isRight = (): boolean =>
                    isComingBack() ||
                    (isDone(BORDER) ? isGone() : isDone(-BORDER) || isShown());
                const lowest =
                    document.documentElement.scrollHeight - innerHeight;
                const wrong: Misstep[] = [];
                for (let y = 0; y < lowest + STEP; y += STEP) {
                    scrollTo({ behavior: 'instant', top: Math.min(y, lowest) });
                    await frame();
                    const start = performance.now();
                    let rightSince = isRight() ? start : Infinity;
                    let now = start;
                    while (now - rightSince < FADED && now - start < PATIENCE) {
                        now = await frame();
                        rightSince = isRight()
                            ? Math.min(rightSince, now)
                            : Infinity;
                    }
                    if (now - rightSince < FADED) {
                        wrong.push({
                            expected: isDone(BORDER) ? 'no bar' : 'the bar',
                            y: Math.round(scrollY),
                        });
                    }
                }

                return wrong;
            },
            {
                BORDER,
                FADED,
                kind: this.kind,
                PATIENCE,
                RIVAL_EDGE,
                STEP,
                WHOLE_SCREEN,
            },
        );
        expect(missteps, 'the bar is right at every place').toEqual([]);
    }

    public async isCalm(): Promise<void> {
        const { covered, down, still, up } = await this.root.evaluate(
            async (
                bar: HTMLElement,
                {
                    GRID,
                    INSIDE,
                    ON_THE_WAY,
                    OPERATED,
                    READING_STEP,
                    REST,
                    REST_EVERY,
                },
            ) => {
                const frame = (): Promise<number> =>
                    new Promise(requestAnimationFrame);
                const seen = {
                    covered: [] as string[],
                    down: 0,
                    still: 0,
                    up: 0,
                };
                let direction: 'down' | 'up' = 'down';
                let movedAt = performance.now();
                let isAway = bar.inert;
                addEventListener(
                    'scroll',
                    () => {
                        movedAt = performance.now();
                    },
                    { passive: true },
                );
                new MutationObserver(() => {
                    if (bar.inert !== isAway) {
                        isAway = bar.inert;
                        seen[direction]++;
                        seen.still += Number(
                            performance.now() - movedAt > ON_THE_WAY,
                        );
                    }
                }).observe(bar, { attributeFilter: ['inert'] });
                const under = (): string[] => {
                    if (bar.inert) {
                        return [];
                    }
                    const { left, right } = bar.getBoundingClientRect();
                    const bottom =
                        innerHeight - parseFloat(getComputedStyle(bar).bottom);
                    const parts = new Set<string>();
                    for (let x = left + INSIDE; x < right; x += GRID) {
                        for (
                            let y = bottom - bar.offsetHeight + INSIDE;
                            y < bottom;
                            y += GRID
                        ) {
                            const part = document
                                .elementsFromPoint(x, y)
                                .find(
                                    (element) =>
                                        !bar.contains(element) &&
                                        element.closest('main'),
                                )
                                ?.closest<HTMLElement>(OPERATED);
                            if (
                                part &&
                                !part.closest('[data-mino-bar-keeps]')
                            ) {
                                parts.add(part.innerText.slice(0, 30));
                            }
                        }
                    }

                    return [...parts].map(
                        (part) => `${String(Math.round(scrollY))}: ${part}`,
                    );
                };
                const read = async (
                    from: number,
                    distance: number,
                ): Promise<void> => {
                    const steps = Math.ceil(Math.abs(distance) / READING_STEP);
                    for (let step = 0; step <= steps; step++) {
                        scrollTo({
                            behavior: 'instant',
                            top: from + (distance * step) / steps,
                        });
                        await frame();
                        if (step % REST_EVERY === 0 || step === steps) {
                            await new Promise((resolve) =>
                                setTimeout(resolve, REST),
                            );
                            if (scrollY === 0) {
                                seen.covered.push(...under());
                            }
                        }
                    }
                };
                const lowest =
                    document.documentElement.scrollHeight - innerHeight;
                await read(0, lowest);
                direction = 'up';
                await read(lowest, -lowest);

                return seen;
            },
            {
                GRID,
                INSIDE,
                ON_THE_WAY,
                OPERATED,
                READING_STEP,
                REST,
                REST_EVERY,
            },
        );
        expect(still, 'the bar never changes without scrolling').toBe(0);
        expect(covered, 'the bar leaves the buttons at the top free').toEqual(
            [],
        );
        expect(down, 'the bar only leaves on the way down').toBeLessThan(2);
        expect(up, 'the bar only comes back on the way up').toBeLessThan(2);
    }
}
