import type { Browser, Locator, Page } from '@playwright/test';

import { expect, test as base } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { siteAddress } from '../pages/content.ts';

export const DesignKind = {
    Classic: 'classic',
    Creme: 'creme',
    GrillMenu: 'grillmenu',
    MenuCard: 'menucard',
    Table: 'table',
    Trifold: 'trifold',
} as const;
export type DesignKind = (typeof DesignKind)[keyof typeof DesignKind];

export interface BoardDesign {
    readonly address: string;
    readonly name: string;
}

export const BOARD = '/menu-tv/';
const FILES = '**/menu-bestanden/**';
const LONGEST_SIGN_IN = 30_000;

const AND_MORE = '& meer';

export class BoardSteps {
    public readonly receipt: Locator;

    public constructor(public readonly page: Page) {
        this.receipt = page.getByRole('region', { name: 'Jouw bon' });
    }

    public async open(question = ''): Promise<void> {
        await chooseBefore(this.page.context(), NOTHING);
        await this.page.goto(siteAddress(`${BOARD}${question}`));
        await expect(this.page.locator('[data-design]').first()).toBeVisible();
    }

    public async signIn(question = ''): Promise<void> {
        await this.open(question);
        await this.receipt.getByRole('button', { name: 'Inloggen' }).click();
        await expect(this.downloadButton().first()).toBeVisible({
            timeout: LONGEST_SIGN_IN,
        });
    }

    public card({ address }: BoardDesign): Locator {
        return this.page.locator(`[data-design="${address}"]`);
    }

    public next(design: BoardDesign): Locator {
        return this.card(design).getByRole('button', {
            name: `Volgende van ${design.name}`,
        });
    }

    public previous(design: BoardDesign): Locator {
        return this.card(design).getByRole('button', {
            name: `Vorige van ${design.name}`,
        });
    }

    public currentScreen(design: BoardDesign): Locator {
        return this.card(design).locator('[data-current-screen]');
    }

    public screenNames(design: BoardDesign): Promise<string[]> {
        return this.card(design)
            .locator('[data-slot="carousel-item"] > a')
            .evaluateAll((links) =>
                links.map(
                    (link) =>
                        link.querySelector('.sr-only')?.textContent.trim() ??
                        '',
                ),
            );
    }

    public screenIds(design: BoardDesign): Promise<string[]> {
        return this.card(design)
            .locator('[data-slot="carousel-item"] > a')
            .evaluateAll((links: HTMLAnchorElement[]) =>
                links.map(
                    ({ href }) =>
                        new URL(href).searchParams.get('screens') ?? '',
                ),
            );
    }

    public async goToScreen(
        design: BoardDesign,
        name: string,
    ): Promise<Locator> {
        const names = await this.screenNames(design);
        const named = names.findIndex((one) =>
            one.toLowerCase().includes(name.toLowerCase()),
        );
        const place =
            named === -1
                ? names.findIndex((one) => one.endsWith(AND_MORE))
                : named;
        expect(place, `${name} is a screen of ${design.name}`).not.toBe(-1);
        for (let step = 0; step < place; step += 1) {
            await this.next(design).click();
            await expect(this.currentScreen(design)).toHaveAccessibleName(
                names[step + 1] ?? '',
            );
        }
        return this.currentScreen(design);
    }

    public async view(design: BoardDesign): Promise<Page> {
        const opened = this.page.waitForEvent('popup');
        await this.currentScreen(design).click();
        return opened;
    }

    public async unfoldReceipt(): Promise<void> {
        const fold = this.receipt.getByRole('button', { name: /^Jouw bon/ });
        if (
            (await fold.count()) > 0 &&
            (await fold.getAttribute('aria-expanded')) === 'false'
        ) {
            await fold.click();
        }
        await expect(
            this.receipt.getByRole('group', { name: 'Achtergrond' }),
        ).toBeVisible();
    }

    public async choosePrintKind(name: 'PDF' | 'PNG'): Promise<void> {
        await this.unfoldReceipt();
        await this.receipt.getByRole('button', { exact: true, name }).click();
    }

    public downloadButton(name: RegExp | string = /^Download/): Locator {
        return this.receipt.getByRole('button', { name });
    }

    public message(text: RegExp | string): Locator {
        return this.page
            .locator('[data-sonner-toast][data-removed=false]')
            .filter({ hasText: text });
    }

    public async pretendFiles(
        answerOf: (name: string) => {
            readonly body: string;
            readonly status: number;
        } | null,
    ): Promise<URL[]> {
        const asked: URL[] = [];
        await this.page.route(FILES, async (route) => {
            const address = new URL(route.request().url());
            asked.push(address);
            const answer = answerOf(fileName(address));
            if (answer !== null) {
                await route.fulfill(answer);
            }
        });
        return asked;
    }
}

export function fileName({ pathname }: URL): string {
    return decodeURIComponent(pathname.split('/').at(-1) ?? '');
}

export function ready(name: string) {
    return { body: `inhoud van ${name}`, status: 200 };
}

async function readBoard(browser: Browser): Promise<readonly BoardDesign[]> {
    const page = await browser.newPage();
    await page.goto(siteAddress(BOARD));
    const cards = page.locator('[data-design]');
    await expect(cards.first()).toBeVisible();
    const designs = await cards.evaluateAll((parts) =>
        parts.map((part) => ({
            address: part.dataset.design ?? '',
            name: part.querySelector('h3')?.textContent.trim() ?? '',
        })),
    );
    await page.close();
    return designs;
}

interface BoardFixtures {
    readonly designOf: (kind: DesignKind) => BoardDesign;
    readonly staffBoard: BoardSteps;
}

export const test = base.extend<BoardFixtures>({
    designOf: async ({ browser, pages }, use) => {
        const known = await pages.designs();
        const board = await readBoard(browser);
        await use((kind) => {
            const found = board.find(({ name }) =>
                known.some((one) => one.design === kind && one.name === name),
            );
            if (found === undefined) {
                throw new Error(`The board has no design of the kind ${kind}.`);
            }
            return found;
        });
    },
    staffBoard: async ({ staffPage }, use) => {
        await use(new BoardSteps(staffPage));
    },
});
