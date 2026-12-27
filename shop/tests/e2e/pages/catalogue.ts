import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ChoiceKind,
    type PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import type { APIResponse, Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { categories } from '../../../infra/start-data/data/dishes.ts';
import { dashboard } from '../access/own-staff.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { LONGEST_CACHE_MS, ONE_PROJECT } from '../menu/shop-data.ts';
import { signInAs, type SignedIn } from '../settings/settings-page.ts';

const LOOK_AGAIN_MS = 5000;
const LONGEST_TEST_MS = 240_000;
const LONGEST_LOAD_MS = 30_000;
const NOT_FOUND = 404;
const QUIET_CATEGORY = 'winkeltje';
const NEAREST_FORM = 'xpath=ancestor::div[.//form][1]';

const Question = z.object({
    code: z.literal(ProblemCode.NeedsConfirmation),
    values: z.object({ code: z.string(), lines: z.array(z.string()) }),
});
const MadeProduct = z.object({ productId: z.string() });
const MadeGroup = z.object({ groupId: z.string() });
const MadeTerm = z.object({ termId: z.string() });
const MadeList = z.object({ price_list: z.object({ id: z.string() }) });
const MadeOffer = z.object({ id: z.string() });
const Categories = z.object({
    product_categories: z.array(z.object({ id: z.string() })).length(1),
});
const Variants = z.object({
    product: z.object({
        variants: z.array(z.object({ id: z.string() })).min(1),
    }),
});
const StoredDish = z.object({
    choices: z.object({
        groups: z.array(z.object({ id: z.string() })),
        state: z.string(),
    }),
    dish: z.looseObject({
        price_cents: z.number().nullable(),
        status: z.string(),
        title: z.string(),
    }),
    offUntil: z.string().nullable(),
    stock: z.object({ number: z.number().nullable() }),
    version: z.string().nullable(),
});
const StoredGroup = z.looseObject({
    choices: z.array(z.looseObject({ id: z.string(), label: z.string() })),
    state: z.string(),
});
const Refusal = z.object({
    code: z.string().optional(),
    message: z.string().optional(),
});

export interface OwnDish {
    readonly address: string;
    readonly id: string;
    readonly name: string;
}

export interface OwnGroup {
    readonly choices: readonly {
        readonly id: string;
        readonly label: string;
    }[];
    readonly id: string;
    readonly staffName: string;
    readonly title: string;
}

interface WantedDish {
    readonly change?: object;
    readonly details?: object;
    readonly isPublished?: boolean;
    readonly name?: string;
    readonly priceCents?: number;
}

interface WantedGroup {
    readonly choices: readonly {
        readonly ingredientId?: string;
        readonly label: string;
        readonly priceCents?: number;
        readonly stock?: number;
    }[];
    readonly shownWhen?: {
        readonly choice_ids: readonly string[];
        readonly group_id: string;
    };
    readonly title?: string;
}

interface WantedPrice {
    readonly cents: number;
    readonly dish: OwnDish;
}

export function ownName(name: string): string {
    return `${name} ${randomUUID().slice(0, 8)}`;
}

function addressFor(name: string): string {
    return name.toLowerCase().replaceAll(' ', '-');
}

export function sitePage({ address }: Pick<OwnDish, 'address'>): string {
    return `/product/${address}/`;
}

export async function send(
    page: Page,
    path: string,
    data: object = {},
    method: 'delete' | 'post' = 'post',
): Promise<APIResponse> {
    const address = dashboard(path);
    const answer = await page.request[method](address, { data });
    if (answer.ok()) {
        return answer;
    }
    const question = Question.safeParse(
        await answer.json().catch(() => null),
    );
    return question.success
        ? page.request[method](address, {
              data: { confirmation: question.data.values.code },
          })
        : answer;
}

export async function read<Answer>(
    page: Page,
    path: string,
    shape: z.ZodType<Answer>,
): Promise<Answer> {
    const answer = await page.request.get(dashboard(path));
    expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
    return shape.parse(await answer.json());
}

export async function refusalOf(
    answer: APIResponse,
): Promise<z.infer<typeof Refusal>> {
    expect(answer.ok(), `${answer.url()} is refused`).toBe(false);
    return Refusal.parse(await answer.json());
}

export class CatalogueMaker {
    private readonly made: string[] = [];

    public constructor(public readonly page: Page) {}

    public async dish({
        change = {},
        details = {},
        isPublished = true,
        name = ownName('Verzonnen proefje'),
        priceCents = 1000,
    }: WantedDish = {}): Promise<OwnDish> {
        const address = addressFor(name);
        const { productId } = await this.make(
            '/admin/shop/dishes',
            {
                allergens_checked: true,
                category_ids: [await this.categoryId(QUIET_CATEGORY)],
                details: { hidden: true, ...details },
                handle: address,
                price_cents: priceCents,
                title: name,
                vat_class: VatClass.Low,
                ...change,
            },
            MadeProduct,
        );
        this.keep(`/admin/products/${productId}`);
        if (isPublished) {
            await this.change(productId, { status: 'published' });
        }
        return { address, id: productId, name };
    }

    public async change(id: string, change: object): Promise<void> {
        const { version } = await this.readDish(id);
        await this.do(`/admin/shop/dishes/${id}`, { change, version });
    }

    public async stock(id: string, wanted: object): Promise<void> {
        const { stock, version } = await this.readDish(id);
        await this.do(`/admin/shop/dishes/${id}/stock`, {
            ...wanted,
            seen_number: stock.number,
            version,
        });
    }

    public readDish(id: string): Promise<z.infer<typeof StoredDish>> {
        return read(this.page, `/admin/shop/dishes/${id}`, StoredDish);
    }

    public async group({
        choices,
        shownWhen,
        title = 'Verzonnen saus',
    }: WantedGroup): Promise<OwnGroup> {
        const staffName = ownName('Verzonnen groep');
        const { groupId } = await this.make(
            '/admin/shop/choice-groups',
            groupBody({ choices, shownWhen, staffName, title }),
            MadeGroup,
        );
        this.keep(`/admin/shop/choice-groups/${groupId}`);
        const stored = await this.readGroup(groupId);
        return { choices: stored.choices, id: groupId, staffName, title };
    }

    public readGroup(id: string): Promise<z.infer<typeof StoredGroup>> {
        return read(
            this.page,
            `/admin/shop/choice-groups/${id}`,
            StoredGroup,
        );
    }

    public async useGroups(
        { id }: OwnDish,
        groups: readonly OwnGroup[],
    ): Promise<void> {
        const { choices } = await this.readDish(id);
        await this.do(`/admin/shop/dishes/${id}/choices`, {
            choices: [],
            group_ids: groups.map((group) => group.id),
            state: choices.state,
        });
    }

    public async term(
        kind: TermKind = TermKind.Ingredient,
        name = ownName('Verzonnen kenmerk'),
    ): Promise<{ readonly id: string; readonly name: string }> {
        const { termId } = await this.make(
            '/admin/shop/terms',
            {
                address: addressFor(name),
                description: null,
                kind,
                name,
            },
            MadeTerm,
        );
        this.keep(`/admin/shop/terms/${termId}`);
        return { id: termId, name };
    }

    public async package(
        items: readonly { readonly amount: number; readonly dish: OwnDish }[],
        price: { readonly rule: PriceRule } & object,
    ): Promise<OwnDish> {
        const name = ownName('Verzonnen pakket');
        const address = addressFor(name);
        const { productId } = await this.make(
            '/admin/shop/packages',
            {
                handle: address,
                items: items.map(({ amount, dish }) => ({
                    amount,
                    product_id: dish.id,
                })),
                price,
                title: name,
            },
            MadeProduct,
        );
        this.keep(`/admin/products/${productId}`);
        return { address, id: productId, name };
    }

    public async offer(
        { id }: OwnDish,
        priceCents: number,
        days: { readonly ends_at?: string; readonly starts_at?: string } = {},
    ): Promise<string> {
        const made = await this.make(
            '/admin/shop/offers',
            {
                dish_id: id,
                ends_at: null,
                price_cents: priceCents,
                starts_at: null,
                ...days,
            },
            MadeOffer,
        );
        this.keep(`/admin/shop/offers/${made.id}`);
        return made.id;
    }

    public async priceList(
        prices: readonly WantedPrice[],
        more: object = {},
    ): Promise<{ readonly id: string; readonly title: string }> {
        const title = ownName('Verzonnen aanbieding');
        const {
            price_list: { id },
        } = await this.make(
            '/admin/price-lists',
            await this.priceListBody(prices, { title, ...more }),
            MadeList,
        );
        this.keep(`/admin/price-lists/${id}`);
        return { id, title };
    }

    public async priceListBody(
        prices: readonly WantedPrice[],
        more: object = {},
    ): Promise<object> {
        return {
            description: 'Verzonnen aanbieding van een test',
            prices: await Promise.all(
                prices.map(async ({ cents, dish }) => ({
                    amount: cents / 100,
                    currency_code: 'eur',
                    variant_id: await this.variantId(dish),
                })),
            ),
            status: 'active',
            title: ownName('Verzonnen aanbieding'),
            type: 'sale',
            ...more,
        };
    }

    public async categoryId(
        key: (typeof categories)[number]['key'],
    ): Promise<string> {
        const handle = categories.find((one) => one.key === key)?.address;
        const { product_categories: found } = await read(
            this.page,
            `/admin/product-categories?fields=id&handle=${handle ?? ''}`,
            Categories,
        );
        return found[0]?.id ?? '';
    }

    public keep(path: string): void {
        this.made.push(path);
    }

    public async removeMade(page: Page): Promise<void> {
        for (const path of this.made.toReversed()) {
            const answer = await send(page, path, {}, 'delete');
            expect(
                answer.ok() || answer.status() === NOT_FOUND,
                `${path} is removed: ${answer.status()}`,
            ).toBe(true);
        }
    }

    public async do(path: string, data: object): Promise<APIResponse> {
        const answer = await send(this.page, path, data);
        expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
        return answer;
    }

    private async make<Answer>(
        path: string,
        data: object,
        shape: z.ZodType<Answer>,
    ): Promise<Answer> {
        return shape.parse(await (await this.do(path, data)).json());
    }

    private async variantId({ id }: OwnDish): Promise<string> {
        const { product } = await read(
            this.page,
            `/admin/products/${id}?fields=id,variants.id`,
            Variants,
        );
        return product.variants[0]?.id ?? '';
    }
}

export function groupBody({
    choices,
    shownWhen,
    staffName,
    title,
}: WantedGroup & { readonly staffName: string }): object {
    return {
        choices: choices.map(
            ({ ingredientId = null, label, priceCents = 0, stock = null }) => ({
                allergen_ids: [],
                available: true,
                id: null,
                ingredient_id: ingredientId,
                label,
                preselected: false,
                price_cents: priceCents,
                short_text: null,
                stock,
            }),
        ),
        help_text: null,
        kind: ChoiceKind.Single,
        maximum: 1,
        minimum: 1,
        required: true,
        shown_when: shownWhen ?? null,
        staff_name: staffName,
        title,
    };
}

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

    public async openDish({ id }: Pick<OwnDish, 'id'>): Promise<void> {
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

export class DishOnSite {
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

export { expect };
