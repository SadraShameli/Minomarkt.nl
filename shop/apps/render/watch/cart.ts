import type { ElementHandle, Page } from 'puppeteer-core';

const COUNT_COOKIE = 'mino_cart_count';
const MOST_DISHES_TRIED = 20;
const BIN = '[data-cart-bin]';
const OPENER = 'main button[data-order-opener]:not([disabled])';
const WINDOW = '[role="dialog"]';
const SUBMIT = `${WINDOW} button[type="submit"]:not([disabled])`;
const EMPTY = 'Je winkelmandje is leeg';
const REQUIRED = 'Verplicht';

export class CheckProblem extends Error {}

async function press(control: ElementHandle<Element>): Promise<void> {
    await control.evaluate((element) => {
        if (element instanceof HTMLElement) {
            element.scrollIntoView({ block: 'center' });
            element.click();
        }
    });
}

async function countInCart(page: Page): Promise<number> {
    const cookies = await page.browserContext().cookies();
    const count = cookies.find(({ name }) => name === COUNT_COOKIE)?.value;
    return Number.parseInt(count ?? '0', 10) || 0;
}

async function choose(page: Page): Promise<boolean> {
    return page.$$eval(
        `${WINDOW} fieldset`,
        (groups, required) => {
            const needed = groups.filter((group) =>
                group.querySelector('legend')?.textContent?.includes(required),
            );
            for (const group of needed) {
                if (group.querySelector('[aria-checked="true"]') === null) {
                    group
                        .querySelector<HTMLElement>(
                            ':is([role="radio"], [role="checkbox"]):not([data-disabled])',
                        )
                        ?.click();
                }
            }
            return needed.length > 0;
        },
        REQUIRED,
    );
}

async function closeWindow(page: Page): Promise<void> {
    await page.keyboard.press('Escape');
    await page.waitForSelector(WINDOW, { hidden: true });
}

export async function addDishWithChoice(page: Page): Promise<void> {
    await page.waitForSelector(OPENER);
    const before = await countInCart(page);
    const openers = await page.$$(OPENER);
    for (const opener of openers.slice(0, MOST_DISHES_TRIED)) {
        await press(opener);
        await page.waitForSelector(SUBMIT);
        if (await choose(page)) {
            const submit = await page.waitForSelector(SUBMIT);
            if (submit) {
                await press(submit);
            }
            await page.waitForSelector(WINDOW, { hidden: true });
            if ((await countInCart(page)) <= before) {
                throw new CheckProblem('The dish did not reach the cart');
            }
            return;
        }
        await closeWindow(page);
    }
    throw new CheckProblem('No dish with a required choice was found');
}

export async function emptyCart(page: Page, address: URL): Promise<void> {
    await page.goto(new URL('/cart/', address).href);
    await page.waitForFunction(
        (bin, empty) =>
            document.querySelector(bin) !== null ||
            document.querySelector('h1')?.textContent?.includes(empty),
        {},
        BIN,
        EMPTY,
    );
    for (
        let lines = (await page.$$(BIN)).length;
        lines > 0;
        lines = (await page.$$(BIN)).length
    ) {
        const [bin] = await page.$$(BIN);
        if (bin) {
            await press(bin);
        }
        await page.waitForFunction(
            (selector, before) =>
                document.querySelectorAll(selector).length < before,
            {},
            BIN,
            lines,
        );
    }
}

export async function hasDishInCart(page: Page): Promise<boolean> {
    return (await countInCart(page)) > 0;
}
