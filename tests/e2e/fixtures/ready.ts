import { PRESSES_READY } from '@minomarkt/web/src/components/frame/keep-presses';
import { type BrowserContext, expect, type Page } from '@playwright/test';

const MARK = 'isShopReady';
const ENTERING = 'main :is([data-entered=opening], [data-entered=entering])';

export function scrollAtOnce(context: BrowserContext): Promise<unknown> {
    return context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('html { scroll-behavior: auto !important; }');
        document.adoptedStyleSheets.push(sheet);
    });
}

export async function openReady(page: Page, address: string): Promise<void> {
    await page.addInitScript(
        ({ event, mark }) => {
            document.addEventListener(event, () => {
                Reflect.set(window, mark, true);
            });
        },
        { event: PRESSES_READY, mark: MARK },
    );
    await page.goto(address);
    await page.waitForFunction(
        (mark) => Reflect.get(window, mark) === true,
        MARK,
    );
}

export async function loadMessages(page: Page): Promise<void> {
    await expect(async () => {
        await page.keyboard.press('Shift');
        await expect(
            page.getByRole('region', { name: 'Meldingen' }),
        ).toHaveCount(1, { timeout: 500 });
    }).toPass();
}

export async function standsStill(page: Page): Promise<void> {
    await expect
        .poll(() =>
            page.evaluate(
                (entering) =>
                    document
                        .getAnimations()
                        .filter(
                            ({ effect, playState }) =>
                                playState === 'running' &&
                                effect instanceof KeyframeEffect &&
                                effect.target?.closest(entering),
                        ).length,
                ENTERING,
            ),
        )
        .toBe(0);
}

export async function isDrawn(page: Page): Promise<void> {
    await page.evaluate(
        () =>
            new Promise((resolve) => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            }),
    );
}

export async function hasMoved(page: Page): Promise<void> {
    await isDrawn(page);
    await page.evaluate(() =>
        Promise.allSettled(
            document
                .getAnimations()
                .filter((animation) => animation instanceof CSSTransition)
                .map(({ finished }) => finished),
        ).then(() => undefined),
    );
}
