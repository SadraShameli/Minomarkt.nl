import { ProblemCode } from '@minomarkt/shared/problems';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryPlace,
    ChoiceKind,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    type APIRequestContext,
    type APIResponse,
    expect,
} from '@playwright/test';
import { z } from 'zod';

import { dashboard, makePerson, signInByCall } from '../access/own-staff.ts';
import { forgetSharedLimits } from './limits.ts';

const NOT_FOUND = 404;

export interface Asker {
    readonly request: APIRequestContext;
}

const Question = z.object({
    code: z.literal(ProblemCode.NeedsConfirmation),
    values: z.object({ code: z.string(), lines: z.array(z.string()) }),
});
const MadeProduct = z.object({ productId: z.string() });
const MadeGroup = z.object({ groupId: z.string() });
const MadeTerm = z.object({ termId: z.string() });
const MadeList = z.object({ price_list: z.object({ id: z.string() }) });
const MadeOffer = z.object({ id: z.string() });
const Category = z.object({ id: z.string() });
const Categories = z.object({ product_categories: z.array(Category) });
const MadeCategory = z.object({ product_category: Category });
const OwnCategory = z.object({
    category: z.record(z.string(), z.unknown()),
    state: z.string(),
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
const StoredPackage = z.object({ version: z.string() });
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
        readonly allergenIds?: readonly string[];
        readonly ingredientId?: string;
        readonly isPreselected?: boolean;
        readonly label: string;
        readonly priceCents?: number;
        readonly stock?: number;
    }[];
    readonly isRequired?: boolean;
    readonly kind?: ChoiceKind;
    readonly maximum?: number;
    readonly minimum?: number;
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
    return `${name} ${crypto.randomUUID().slice(0, 8)}`;
}

function addressFor(name: string): string {
    return name.toLowerCase().replaceAll(' ', '-');
}

export async function send(
    page: Asker,
    path: string,
    data: object = {},
    method: 'delete' | 'post' = 'post',
): Promise<APIResponse> {
    await forgetSharedLimits();
    const address = dashboard(path);
    const answer = await page.request[method](address, { data });
    if (answer.ok()) {
        return answer;
    }
    const question = Question.safeParse(await answer.json().catch(() => null));
    return question.success
        ? page.request[method](address, {
              data: { confirmation: question.data.values.code },
          })
        : answer;
}

export async function read<Answer>(
    page: Asker,
    path: string,
    shape: z.ZodType<Answer>,
): Promise<Answer> {
    await forgetSharedLimits();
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

const CHOICE_GROUPS = '/admin/shop/choice-groups';

export class CatalogueMaker {
    private readonly made: string[] = [];

    public constructor(public readonly page: Asker) {}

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
                category_ids: [await this.categoryId()],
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
        title = 'Verzonnen saus',
        ...wanted
    }: WantedGroup): Promise<OwnGroup> {
        const staffName = ownName('Verzonnen groep');
        const { groupId } = await this.make(
            '/admin/shop/choice-groups',
            groupBody({ ...wanted, staffName, title }),
            MadeGroup,
        );
        this.keep(`/admin/shop/choice-groups/${groupId}`);
        const stored = await this.readGroup(groupId);
        return { choices: stored.choices, id: groupId, staffName, title };
    }

    public readGroup(id: string): Promise<z.infer<typeof StoredGroup>> {
        return read(this.page, `/admin/shop/choice-groups/${id}`, StoredGroup);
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
        price: PackagePrice,
        { isPublished = true }: Pick<WantedDish, 'isPublished'> = {},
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
        if (isPublished) {
            const path = `/admin/shop/packages/${productId}`;
            const { version } = await read(this.page, path, StoredPackage);
            await this.do(path, { change: { status: 'published' }, version });
        }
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

    public async categoryId(): Promise<string> {
        const { product_categories: known } = await read(
            this.page,
            '/admin/product-categories?fields=id&limit=1',
            Categories,
        );
        if (known[0] !== undefined) {
            return known[0].id;
        }
        return (await this.makeCategory()).id;
    }

    public async hiddenCategory(): Promise<{
        readonly id: string;
        readonly name: string;
    }> {
        const made = await this.makeCategory();
        const path = `/admin/shop/categories/${made.id}`;
        const { category, state } = await read(this.page, path, OwnCategory);
        await this.do(path, {
            category: {
                ...category,
                hidden_places: Object.values(CategoryPlace),
            },
            state,
        });
        return made;
    }

    public keep(path: string): void {
        this.made.push(path);
    }

    public async removeMade(page: Asker = this.page): Promise<void> {
        const isGroup = (path: string) => path.startsWith(CHOICE_GROUPS);
        const lastFirst = this.made.toReversed();
        for (const path of [
            ...lastFirst.filter((path) => !isGroup(path)),
            ...lastFirst.filter(isGroup),
        ]) {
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

    private async makeCategory() {
        const name = ownName('Verzonnen categorie');
        const { product_category: made } = await this.make(
            '/admin/product-categories',
            {
                handle: addressFor(name),
                is_active: true,
                is_internal: false,
                name,
            },
            MadeCategory,
        );
        this.keep(`/admin/product-categories/${made.id}`);
        return { id: made.id, name };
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

export async function signInMaker(
    request: APIRequestContext,
): Promise<CatalogueMaker> {
    await signInByCall({ request }, await makePerson(request, Role.Owner));
    return new CatalogueMaker({ request });
}

function groupBody({
    choices,
    isRequired = true,
    kind = ChoiceKind.Single,
    maximum = 1,
    minimum = 1,
    shownWhen,
    staffName,
    title,
}: WantedGroup & { readonly staffName: string }): object {
    return {
        choices: choices.map(
            ({
                allergenIds = [],
                ingredientId = null,
                isPreselected = false,
                label,
                priceCents = 0,
                stock = null,
            }) => ({
                allergen_ids: allergenIds,
                available: true,
                id: null,
                ingredient_id: ingredientId,
                label,
                preselected: isPreselected,
                price_cents: priceCents,
                short_text: null,
                stock,
            }),
        ),
        help_text: null,
        kind,
        maximum,
        minimum,
        required: isRequired,
        shown_when: shownWhen ?? null,
        staff_name: staffName,
        title,
    };
}
