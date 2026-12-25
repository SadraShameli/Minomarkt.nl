import { expect, type Locator, type Page } from '@playwright/test';

interface BarKind {
    bar: string;
    footerEdge: number;
    rivals: string;
    rivalEdge: number;
}

interface Misstep {
    expected: string;
    y: number;
}

export const Bar = {
    Cart: {
        bar: '[data-mino-cart-bar]',
        footerEdge: 50,
        rivalEdge: 0,
        rivals: '[data-mino-cart-checkout]',
    },
    Order: {
        bar: '[data-mino-order-bar]',
        footerEdge: 50,
        rivalEdge: 0.35,
        rivals: '[data-mino-bar-rival], main form[data-mino-form-check], .mino-package-receipt, .mino-review-form',
    },
} as const satisfies Record<string, BarKind>;

const STEP = 260;
const PATIENCE = 2500;
const BORDER = 60;
const FADED = 450;
const GAP = 12;
const INSIDE = 20;
const SHORTEST_STAY = 0.6;
const CONTROLS =
    'a, button, input, select, textarea, summary, label, .woocommerce-Price-amount, [data-mino-bar-clear]';
const ORDER_CONTROLS =
    '[data-mino-quick-view], [data-mino-bundle-add], [data-mino-dish-add], [data-mino-step]';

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
                CONTROLS,
                FADED,
                GAP,
                INSIDE,
                kind,
                ORDER_CONTROLS,
                PATIENCE,
                SHORTEST_STAY,
                STEP,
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
                const hasReason = (border: number): boolean =>
                    footer.getBoundingClientRect().top <
                        innerHeight - kind.footerEdge - border ||
                    [...document.querySelectorAll(kind.rivals)].some(
                        (rival) => {
                            const { bottom, height, top } =
                                rival.getBoundingClientRect();

                            return (
                                height > 0 &&
                                top < innerHeight - border &&
                                bottom > innerHeight * kind.rivalEdge + border
                            );
                        },
                    );
                const isBetweenReasons = (): boolean => {
                    const above = [
                        ...document.querySelectorAll(kind.rivals),
                    ].map(
                        (rival) =>
                            rival.getBoundingClientRect().bottom -
                            innerHeight * kind.rivalEdge,
                    );
                    const below = [
                        footer.getBoundingClientRect().top + kind.footerEdge,
                        ...[...document.querySelectorAll(kind.rivals)].map(
                            (rival) => rival.getBoundingClientRect().top,
                        ),
                    ].map((top) => top - innerHeight);
                    const last = Math.max(
                        -Infinity,
                        ...above.filter((end) => end <= 0),
                    );
                    const next = Math.min(
                        ...below.filter((start) => start >= 0),
                    );

                    return next - last < innerHeight * SHORTEST_STAY + BORDER;
                };
                const controls = bar.matches('[data-mino-bar-holds]')
                    ? ORDER_CONTROLS
                    : CONTROLS;
                const isInText = (control: Element): boolean =>
                    control instanceof HTMLAnchorElement &&
                    (getComputedStyle(control).display === 'inline' ||
                        control.querySelector('img, picture') !== null);
                const coversControl = (margin: number): boolean => {
                    const { offsetHeight, offsetWidth } = bar;
                    const left = (innerWidth - offsetWidth) / 2 - margin;
                    const right = left + offsetWidth + 2 * margin;
                    const bottom =
                        innerHeight -
                        parseFloat(getComputedStyle(bar).bottom) +
                        margin;
                    const top = bottom - offsetHeight - 2 * margin;

                    return [
                        ...document.querySelectorAll(`main :is(${controls})`),
                    ]
                        .filter(
                            (control) =>
                                !bar.contains(control) &&
                                !control.closest('[data-mino-bar-keeps]') &&
                                !isInText(control) &&
                                control.checkVisibility({
                                    visibilityProperty: true,
                                }),
                        )
                        .map((control) => control.getBoundingClientRect())
                        .some(
                            (box) =>
                                box.left < right &&
                                box.right > left &&
                                box.top < bottom &&
                                box.bottom > top,
                        );
                };
                const isRight = (): boolean => {
                    if (hasReason(BORDER) || coversControl(-INSIDE)) {
                        return isGone();
                    }

                    return (
                        hasReason(-BORDER) ||
                        isBetweenReasons() ||
                        coversControl(GAP + 2) ||
                        isShown()
                    );
                };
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
                            expected: hasReason(BORDER) ? 'no bar' : 'the bar',
                            y: Math.round(scrollY),
                        });
                    }
                }

                return wrong;
            },
            {
                BORDER,
                CONTROLS,
                FADED,
                GAP,
                INSIDE,
                kind: this.kind,
                ORDER_CONTROLS,
                PATIENCE,
                SHORTEST_STAY,
                STEP,
            },
        );
        expect(missteps, 'the bar is right at every place').toEqual([]);
    }
}
