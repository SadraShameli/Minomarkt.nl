import { PRESSES_READY } from '@minomarkt/web/src/components/frame/keep-presses';
import {
    type BrowserContext,
    expect,
    type Locator,
    type Page,
} from '@playwright/test';

const MARK = 'isShopReady';
const PRESS_RESTS_MS = 500;
const LATE_FIELDS =
    'footer form input[type=email], main [data-slot=search-field] input[type=search]:not([role=combobox])';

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

export async function loadLateFields(page: Page): Promise<void> {
    for (const plain of await page.locator(LATE_FIELDS).elementHandles()) {
        await expect(async () => {
            await plain.dispatchEvent('pointerover');
            expect(await plain.evaluate((part) => part.isConnected)).toBe(
                false,
            );
        }).toPass();
    }
}

export async function isAlive(part: Locator): Promise<void> {
    await expect
        .poll(() =>
            part.evaluate((element) => {
                const key = Object.keys(element).find((name) =>
                    name.startsWith('__reactFiber'),
                );
                if (key === undefined) {
                    return false;
                }
                interface Fiber {
                    readonly memoizedState: {
                        readonly dehydrated?: unknown;
                    } | null;
                    readonly return: Fiber | null;
                }
                const own = Reflect.get(element, key) as Fiber;
                for (let at: Fiber | null = own; at; at = at.return) {
                    if (at.memoizedState?.dehydrated) {
                        return false;
                    }
                }
                return true;
            }),
        )
        .toBe(true);
}

export async function pressCounts(page: Page): Promise<void> {
    const from = await page.evaluate(() => performance.now());
    await page.waitForFunction(
        (until) => performance.now() > until,
        from + PRESS_RESTS_MS,
    );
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
