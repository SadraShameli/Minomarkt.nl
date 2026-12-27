import { Role } from '@minomarkt/shared/values/people';
import type { Locator, Page } from '@playwright/test';

import { dashboard } from '../access/own-staff.ts';
import { CatalogueMaker } from '../fixtures/catalogue-maker.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { LONGEST_CACHE_MS, ONE_PROJECT } from '../menu/shop-data.ts';
import { type SignedIn, signInAs } from '../settings/settings-page.ts';

const LOOK_AGAIN_MS = 5000;
const LONGEST_TEST_MS = 240_000;
const LONGEST_LOAD_MS = 30_000;
const NEAREST_FORM = 'xpath=ancestor::div[.//form][1]';

export class CataloguePage {
    public constructor(public readonly page: Page) {}

    public async open(path: string): Promise<void> {
        await this.page.goto(dashboard(`/app${path}`));
        await expect(this.page.locator('main').first()).not.toBeEmpty({
            timeout: LONGEST_LOAD_MS,
        });
        await expect(this.page.getByText('Even geduld.')).toHaveCount(0, {
            timeout: LONGEST_LOAD_MS,
        });
    }

    public async openDish({ id }: { readonly id: string }): Promise<void> {
        await this.open(`/products/${id}`);
        for (const name of ['Prijs en btw', 'Eerdere versies']) {
            await expect(
                this.page.getByRole('heading', { exact: true, name }),
            ).toBeVisible({ timeout: LONGEST_LOAD_MS });
        }
        await expect(this.page.getByText('Even geduld.')).toHaveCount(0);
    }

    public form(title: string): Locator {
        return this.page
            .getByRole('heading', { exact: true, name: title })
            .locator(NEAREST_FORM);
    }

    public field(within: Locator, label: string): Locator {
        return within.getByLabel(label, { exact: true });
    }

    public async choose(
        within: Locator,
        label: string,
        option: string,
    ): Promise<void> {
        await this.field(within, label).click();
        await this.page
            .getByRole('option', { exact: true, name: option })
            .click();
    }

    public async find(
        within: Locator,
        label: string,
        option: string,
    ): Promise<void> {
        const list = within.getByRole('combobox', { exact: true, name: label });
        await list.click();
        await list.fill(option);
        await this.page
            .getByRole('option', { exact: true, name: option })
            .click();
    }

    public async save(within: Locator): Promise<void> {
        await within
            .getByRole('button', { exact: true, name: 'Opslaan' })
            .click();
    }

    public async isSaved(within: Locator): Promise<void> {
        await expect(this.says('Opgeslagen.')).toBeVisible();
        await expect(
            within.getByRole('button', { exact: true, name: 'Opslaan' }),
        ).toHaveCount(0);
    }

    public says(text: RegExp | string): Locator {
        return this.page.getByText(text).first();
    }

    public question(): Locator {
        return this.page.getByRole('alertdialog');
    }

    public async answer(button = 'Bevestigen'): Promise<void> {
        await this.question()
            .getByRole('button', { exact: true, name: button })
            .click();
        await expect(this.question()).toBeHidden();
    }
}

class DishOnSite {
    public readonly steps: OrderSteps;

    public constructor(
        public readonly page: Page,
        private readonly address: string,
    ) {
        this.steps = new OrderSteps(page);
    }

    public async open(): Promise<void> {
        await this.page.goto(this.address);
    }

    public async status(): Promise<number> {
        return (await this.page.request.get(this.address)).status();
    }

    public async becomes(look: () => Promise<void>): Promise<void> {
        await expect(async () => {
            await this.open();
            await look();
        }).toPass({ intervals: [LOOK_AGAIN_MS], timeout: LONGEST_CACHE_MS });
    }

    public shows(text: RegExp | string): Promise<void> {
        return this.becomes(() =>
            expect(
                this.page.getByRole('main').getByText(text).first(),
            ).toBeVisible({ timeout: LOOK_AGAIN_MS }),
        );
    }

    public canBeOrdered(isOpen: boolean): Promise<void> {
        return this.becomes(async () => {
            await expect(
                this.page.getByRole('heading', { level: 1 }),
            ).toBeVisible({ timeout: LOOK_AGAIN_MS });
            await expect(this.steps.orderButton()).toBeVisible({
                timeout: LOOK_AGAIN_MS,
                visible: isOpen,
            });
        });
    }

    public offers(
        group: string,
        label: string,
        isOpen: boolean,
    ): Promise<void> {
        return this.becomes(async () => {
            await this.steps.orderButton().click();
            await this.steps.isReady();
            await expect(
                this.steps
                    .choice(group, label)
                    .and(this.page.locator(':not([data-disabled])')),
            ).toHaveCount(isOpen ? 1 : 0, { timeout: LOOK_AGAIN_MS });
        });
    }
}

interface CatalogueFixtures {
    readonly make: CatalogueMaker;
    readonly onSite: (address: string) => Promise<DishOnSite>;
    readonly owner: CataloguePage;
    readonly staff: SignedIn;
}

export const test = base.extend<CatalogueFixtures>({
    make: async ({ newVisitor, request }, use) => {
        const visit = { newVisitor, request };
        const make = new CatalogueMaker(
            (await signInAs(Role.Owner, visit)).page,
        );
        await use(make);
        await make.removeMade((await signInAs(Role.Owner, visit)).page);
    },
    onSite: async ({ newVisitor }, use) => {
        await use(
            async (address) => new DishOnSite(await newVisitor(), address),
        );
    },
    owner: async ({ newVisitor, request }, use) => {
        const { page } = await signInAs(Role.Owner, { newVisitor, request });
        await use(new CataloguePage(page));
    },
    staff: async ({ newVisitor, request }, use) => {
        await use(await signInAs(Role.Staff, { newVisitor, request }));
    },
});

export function changeWholeShop(): void {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The dishes belong to the whole shop, so one browser changes them.',
        );
        test.setTimeout(LONGEST_TEST_MS);
    });
}

export { expect } from '../fixtures/shop.ts';
export {
    type OwnDish,
    type OwnGroup,
    ownName,
    read,
    refusalOf,
    send,
} from '../fixtures/catalogue-maker.ts';
export { dishPage as sitePage } from '../menu/shop-data.ts';
