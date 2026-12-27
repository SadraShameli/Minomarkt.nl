import type { Locator, Page } from '@playwright/test';

import { expect, test as base } from '../fixtures/shop.ts';
import { siteAddress } from '../pages/content.ts';

export const DESIGN = {
    Classic: { address: 'proefscherm-klassiek', name: 'Proefscherm klassiek' },
    Creme: { address: 'proefscherm-creme', name: 'Proefscherm crème' },
    Table: {
        address: 'proefkaart-voor-op-tafel',
        name: 'Proefkaart voor op tafel',
    },
    GrillMenu: {
        address: 'proefmenu-van-de-grill',
        name: 'Proefmenu van de grill',
    },
    MenuCard: { address: 'proefmenukaart', name: 'Proefmenukaart' },
    Trifold: { address: 'proeffolder', name: 'Proeffolder' },
} as const;

type InventedDesign = (typeof DESIGN)[keyof typeof DESIGN];

const BOARD = '/menu-tv/';
const FILES = '**/menu-bestanden/**';
const DESIGNS = Object.keys(DESIGN).length;
const LONGEST_SIGN_IN = 30_000;

export class BoardSteps {
    public readonly receipt: Locator;

    public constructor(public readonly page: Page) {
        this.receipt = page.getByRole('region', { name: 'Jouw bon' });
    }

    public async open(question = ''): Promise<void> {
        await this.page.goto(siteAddress(`${BOARD}${question}`));
        await expect(this.page.locator('[data-design]')).toHaveCount(DESIGNS);
    }

    public async signIn(question = ''): Promise<void> {
        await this.open(question);
        await this.receipt.getByRole('button', { name: 'Inloggen' }).click();
        await expect(this.downloadButton().first()).toBeVisible({
            timeout: LONGEST_SIGN_IN,
        });
    }

    public card({ address }: InventedDesign): Locator {
        return this.page.locator(`[data-design="${address}"]`);
    }

    public next(design: InventedDesign): Locator {
        return this.card(design).getByRole('button', {
            name: `Volgende van ${design.name}`,
        });
    }

    public previous(design: InventedDesign): Locator {
        return this.card(design).getByRole('button', {
            name: `Vorige van ${design.name}`,
        });
    }

    public currentScreen(design: InventedDesign): Locator {
        return this.card(design).locator('[data-current-screen]');
    }

    public screenNames(design: InventedDesign): Promise<string[]> {
        return this.card(design)
            .locator('[data-slot="carousel-item"] > a')
            .evaluateAll((links) =>
                links.map((link) => link.getAttribute('aria-label') ?? ''),
            );
    }

    public async goToScreen(
        design: InventedDesign,
        name: RegExp,
    ): Promise<Locator> {
        const names = await this.screenNames(design);
        const place = names.findIndex((one) => name.test(one));
        expect(place, `${name} is a screen of ${design.name}`).not.toBe(-1);
        for (let step = 0; step < place; step += 1) {
            await this.next(design).click();
            await expect(this.currentScreen(design)).toHaveAttribute(
                'aria-label',
                names[step + 1] ?? '',
            );
        }
        return this.currentScreen(design);
    }

    public async view(design: InventedDesign): Promise<Page> {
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
            .locator('[data-slot="toast"]:not([data-ending-style])')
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

export const test = base.extend<{ staffBoard: BoardSteps }>({
    staffBoard: async ({ staffPage }, use) => {
        const board = new BoardSteps(staffPage);
        await board.signIn();
        await use(board);
    },
});
