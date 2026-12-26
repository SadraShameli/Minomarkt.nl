import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { AmountPart, DepositMode } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '../../../lib/hidden-products.ts';
import { throwProblem } from '../../../lib/problem.ts';
import { CHOICES_MODULE } from '../../../modules/choices/index.ts';
import type { ChoicesService } from '../../../modules/choices/service.ts';
import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import {
    type PriceOfVariant,
    readMedusaPrices,
} from '../../catalogue/write-price-change.ts';
import { offerNow } from '../../menu/dish-price.ts';
import { BACK_KINDS } from './money-facts.ts';
import type { Period } from './period.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    figure,
    figuresBlock,
    periodText,
    tableBlock,
    text,
} from './view.ts';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

const MODE_NAMES = {
    [DepositMode.Off]: 'Uit',
    [DepositMode.Included]: 'Inbegrepen in de prijs',
    [DepositMode.Separate]: 'Apart op de bon',
} as const satisfies Readonly<Record<DepositMode, string>>;

export const DISH_COLUMNS = [
    'Gerecht',
    'Prijs',
    'Statiegeld',
    'Prijs zonder statiegeld',
    'Keuzegroepen',
];

const Category = z.object({
    id: z.string(),
    handle: z.string(),
    name: z.string(),
});
export type Category = z.infer<typeof Category>;

const Product = z.object({
    id: z.string(),
    title: z.string(),
    handle: z.string(),
    type: z.object({ value: z.string() }).nullish(),
    categories: z.array(z.object({ id: z.string() })).nullish(),
    variants: z.array(z.object({ id: z.string() })).nullish(),
});
type Product = z.infer<typeof Product>;

export interface DepositQuestion {
    readonly category: string | null;
    readonly period: Period | null;
}

interface DepositDish {
    readonly categoryIds: readonly string[];
    readonly choiceGroups: number;
    readonly depositCents: number;
    readonly name: string;
    readonly priceCents: number | null;
}

function queryOf(scope: MedusaContainer) {
    return scope.resolve(ContainerRegistrationKeys.QUERY);
}

export async function readCategories(scope: MedusaContainer): Promise<Category[]> {
    const { data } = await queryOf(scope).graph({
        entity: 'product_category',
        fields: ['id', 'handle', 'name'],
    });
    return z
        .array(Category)
        .parse(data)
        .toSorted((one, other) => one.name.localeCompare(other.name, 'nl'));
}

async function readProducts(scope: MedusaContainer): Promise<Product[]> {
    const { data } = await queryOf(scope).graph({
        entity: 'product',
        fields: [
            'id',
            'title',
            'handle',
            'type.value',
            'categories.id',
            'variants.id',
        ],
    });
    return z
        .array(Product)
        .parse(data)
        .filter(
            ({ handle, type }) =>
                !HIDDEN.includes(handle) && type?.value !== PACKAGE_TYPE,
        );
}

function priceNow(
    price: PriceOfVariant | undefined,
    now: Date,
): number | null {
    return price === undefined
        ? null
        : (offerNow(price, [], now)?.priceCents ?? price.priceCents);
}

async function readDishes(
    scope: MedusaContainer,
    now: Date,
): Promise<DepositDish[]> {
    const products = await readProducts(scope);
    const ofDishes = { product_id: products.map(({ id }) => id) };
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const [details, groups, dishChoices] = await Promise.all([
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails(ofDishes, {
                select: ['id', 'product_id', 'deposit_cents'],
            }),
        choices.listDishChoiceGroups(ofDishes, {
            select: ['id', 'product_id'],
        }),
        choices.listDishChoices(ofDishes, { select: ['id', 'variant_id'] }),
    ]);
    const ofChoices = new Set(dishChoices.map(({ variant_id }) => variant_id));
    const variants = new Map(
        products.map(({ id, variants: own }) => [
            id,
            own?.find((variant) => !ofChoices.has(variant.id))?.id ?? '',
        ]),
    );
    const prices = await readMedusaPrices(
        scope,
        [...variants.values()].filter(Boolean),
        now,
    );
    const deposits = new Map(
        details.map((row) => [row.product_id, row.deposit_cents]),
    );
    const groupsOf = Map.groupBy(groups, ({ product_id }) => product_id);
    return products
        .map(({ categories, id, title }) => ({
            categoryIds: (categories ?? []).map((category) => category.id),
            choiceGroups: groupsOf.get(id)?.length ?? 0,
            depositCents: deposits.get(id) ?? 0,
            name: title,
            priceCents: priceNow(prices.get(variants.get(id) ?? ''), now),
        }))
        .toSorted((one, other) => one.name.localeCompare(other.name, 'nl'));
}

function dishesTable(
    title: string,
    dishes: readonly DepositDish[],
): ReportBlock {
    return tableBlock(
        title,
        DISH_COLUMNS,
        dishes.map(({ choiceGroups, depositCents, name, priceCents }) => [
            text(name),
            priceCents === null ? null : cents(priceCents),
            cents(depositCents),
            priceCents === null ? null : cents(priceCents - depositCents),
            count(choiceGroups),
        ]),
    );
}

function amountsBlock(dishes: readonly DepositDish[]): ReportBlock {
    const perAmount = Map.groupBy(dishes, ({ depositCents }) => depositCents);
    return tableBlock(
        'Gerechten per bedrag',
        ['Statiegeld', 'Gerechten'],
        [...perAmount]
            .toSorted(([one], [other]) => one - other)
            .map(([amount, own]) => [cents(amount), count(own.length)]),
    );
}

function categoriesBlock(
    categories: readonly Category[],
    dishes: readonly DepositDish[],
): ReportBlock {
    return tableBlock(
        'Per categorie',
        ['Categorie', 'Met statiegeld', 'Zonder statiegeld'],
        categories.map(({ id, name }) => {
            const own = dishes.filter(({ categoryIds }) =>
                categoryIds.includes(id),
            );
            const withDeposit = own.filter(
                ({ depositCents }) => depositCents > 0,
            );
            return [
                text(name),
                count(withDeposit.length),
                count(own.length - withDeposit.length),
            ];
        }),
    );
}

async function bookedBlock(
    scope: MedusaContainer,
    period: Period,
): Promise<ReportBlock> {
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows({
            booked_on: { $gte: period.from, $lte: period.to },
            part: AmountPart.Deposit,
        });
    const total = (
        amounts: typeof rows,
        column: 'net_cents' | 'vat_cents',
    ): number => amounts.reduce((sum, row) => sum + row[column], 0);
    const back = rows.filter(({ kind }) => BACK_KINDS.includes(kind));
    const sold = rows.filter(({ kind }) => !BACK_KINDS.includes(kind));
    return figuresBlock(`Verkocht op boekdag: ${periodText(period)}`, [
        figure('Statiegeld verkocht', cents(total(sold, 'net_cents'))),
        figure('Statiegeld teruggegeven', cents(0 - total(back, 'net_cents'))),
        figure('Btw over statiegeld', cents(total(rows, 'vat_cents'))),
    ]);
}

function findCategory(
    categories: readonly Category[],
    asked: string,
): Category {
    const found = categories.find(
        ({ handle, id, name }) =>
            handle === asked ||
            id === asked ||
            name.toLowerCase() === asked.toLowerCase(),
    );
    return found ?? throwProblem(ProblemCode.NotFound, {});
}

export async function readDeposits(
    scope: MedusaContainer,
    { category: asked, period }: DepositQuestion,
    now: Date = new Date(),
): Promise<ReportView> {
    const categories = await readCategories(scope);
    const category = asked === null ? null : findCategory(categories, asked);
    const [{ depositMode }, all] = await Promise.all([
        readSettings(SettingGroup.Ordering),
        readDishes(scope, now),
    ]);
    const dishes =
        category === null
            ? all
            : all.filter(({ categoryIds }) =>
                  categoryIds.includes(category.id),
              );
    const withDeposit = dishes.filter(({ depositCents }) => depositCents > 0);
    const without = dishes.filter(({ depositCents }) => depositCents === 0);
    return buildReport({
        blocks: [
            figuresBlock('Instelling', [
                figure('Statiegeld', text(MODE_NAMES[depositMode])),
                figure('Gerechten met statiegeld', count(withDeposit.length)),
                ...(category === null
                    ? []
                    : [
                          figure(
                              'Gerechten zonder statiegeld',
                              count(without.length),
                          ),
                      ]),
            ]),
            amountsBlock(withDeposit),
            dishesTable('Gerechten met statiegeld', withDeposit),
            ...(category === null
                ? [categoriesBlock(categories, all)]
                : [dishesTable('Gerechten zonder statiegeld', without)]),
            ...(period === null ? [] : [await bookedBlock(scope, period)]),
        ],
        contents: [
            'Prijzen en statiegeld van nu.',
            'Verkocht statiegeld telt op de boekdag, zonder onbetaalde bestellingen.',
            'Een geannuleerde bestelling gaat eraf, een terugbetaling staat bij teruggegeven.',
        ].join(' '),
        date: DateName.Now,
        madeAt: now,
        period: null,
        title: category === null ? 'Statiegeld' : `Statiegeld · ${category.name}`,
    });
}
