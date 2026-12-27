import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { DISH_MODULE } from '~/modules/dish/index';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import {
    keepVersions,
    KEPT_VERSIONS,
    takeBackVersions,
    VersionContent,
} from '~/workflows/catalogue/write-version';

interface Row {
    id: string;
    content: unknown;
    number: number;
    person: string | null;
    product_id: string;
    subject: VersionSubject;
}

const PRODUCT = {
    id: 'prod_1',
    title: 'Invented soup',
    subtitle: null,
    description: 'Warm',
    handle: 'invented-soup',
    status: 'published',
    weight: 400,
    images: [
        { url: '/two.jpg', rank: 1, metadata: null },
        { url: '/one.jpg', rank: 0, metadata: { photo_id: 7 } },
    ],
    categories: [{ id: 'cat_2' }, { id: 'cat_1' }],
    tags: [],
    dish_terms: [{ id: 'term_1' }],
    variants: [
        { id: 'variant_choice', sku: null, allow_backorder: false },
        { id: 'variant_1', sku: '12', allow_backorder: true },
    ],
};

const DETAILS = {
    position: 1,
    publish_at: new Date('2027-01-09T12:00:00.000Z'),
    search_title: null,
    search_description: null,
    packaged: null,
    usage_text: null,
    deposit_cents: 0,
    preorder_day: null,
    order_until: null,
    unit: 'piece',
    low_stock_at: null,
    one_per_order: false,
    mail_note: null,
    hidden: false,
    related_title: null,
    related_text: null,
    related_address: null,
    related_button: null,
    related_new_tab: false,
    extras: [],
    allergens_checked_by: null,
    allergens_checked_at: null,
    available: true,
    off_until: null,
    sales_rank: 3,
};

type NewRow = Omit<Row, 'id'> & Partial<Pick<Row, 'id'>>;

function asStored(content: unknown): unknown {
    const text = JSON.stringify(content);
    return JSON.parse(text);
}

let details: Record<string, unknown>;
let product: Record<string, unknown>;
let rows: Row[];
let scope: MedusaContainer;

const emit = vi.fn();

function makeScope(): MedusaContainer {
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({ entity }: { entity: string }) => ({
                data:
                    entity === 'product'
                        ? [product]
                        : [
                              {
                                  id: 'variant_1',
                                  product_id: 'prod_1',
                                  price_set: { id: 'pset_1' },
                              },
                          ],
            }),
        },
        [Modules.EVENT_BUS]: { emit },
        [Modules.PRICING]: {
            listPrices: async () => [
                {
                    amount: 5.5,
                    currency_code: 'eur',
                    id: 'price_1',
                    price_set_id: 'pset_1',
                },
            ],
        },
        [Modules.TAX]: {
            listTaxRateRules: async () => [
                { reference_id: 'prod_1', tax_rate: { code: VatClass.Low } },
            ],
        },
        [CHOICES_MODULE]: {
            listDishChoiceGroups: async () => [
                { group_id: 'group_1', position: 0 },
            ],
            listDishChoices: async () => [
                {
                    choice_id: 'choice_1',
                    label: null,
                    price_cents: 50,
                    variant_id: 'variant_choice',
                    available: false,
                },
            ],
        },
        [DISH_MODULE]: {
            listDishDetails: async () => [details],
            listCatalogueVersions: async () =>
                rows.toSorted((one, other) => other.number - one.number),
            createCatalogueVersions: async (made: NewRow | NewRow[]) => {
                const all = [made].flat().map((row) => ({
                    ...row,
                    id: row.id ?? `version_${row.number}`,
                    content: asStored(row.content),
                }));
                rows.push(...all);
                return all[0];
            },
            deleteCatalogueVersions: async (ids: string[]) => {
                rows = rows.filter(({ id }) => !ids.includes(id));
            },
        },
        [PACKAGES_MODULE]: {
            listPackageDetails: async () => [
                {
                    ...DETAILS,
                    subtitle: 'For two',
                    square_photo: null,
                    price_rule: 'percent',
                    value: 1000,
                },
            ],
            listPackageItems: async (asked: { package_id?: string }) =>
                asked.package_id === undefined
                    ? []
                    : [{ product_id: 'prod_2', amount: 2, position: 0 }],
        },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

beforeEach(() => {
    emit.mockReset().mockResolvedValue(undefined);
    details = { ...DETAILS };
    product = { ...PRODUCT, type: null };
    rows = [];
    scope = makeScope();
});

describe('a version of a dish', () => {
    it('holds the whole dish without stock and what is off', async () => {
        await keepVersions(scope, ['prod_1'], 'staff_1');
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            number: 1,
            person: 'staff_1',
            subject: 'dish',
            content: {
                shape: 1,
                title: 'Invented soup',
                product_number: '12',
                allow_backorder: true,
                price_cents: 550,
                vat_class: 'low',
                category_ids: ['cat_1', 'cat_2'],
                term_ids: ['term_1'],
                photos: [
                    { address: '/one.jpg', photo_id: '7' },
                    { address: '/two.jpg', photo_id: null },
                ],
                choice_groups: [{ group_id: 'group_1', position: 0 }],
                details: { publish_at: '2027-01-09T12:00:00.000Z' },
            },
        });
        const written = JSON.stringify(rows[0]?.content);
        expect(written).not.toMatch(/"available"|off_until|sales_rank/);
        expect(VersionContent.parse(rows[0]?.content)).toEqual(
            rows[0]?.content,
        );
    });

    it('is not made when nothing changed', async () => {
        await keepVersions(scope, ['prod_1'], null);
        details = { ...DETAILS, available: false, sales_rank: 1 };
        await keepVersions(scope, ['prod_1'], null);
        expect(rows).toHaveLength(1);
        details = { ...DETAILS, hidden: true };
        await keepVersions(scope, ['prod_1'], null);
        expect(rows.map(({ number }) => number)).toEqual([1, 2]);
    });

    it('keeps the last 50, and an undo brings the oldest back', async () => {
        rows = Array.from({ length: KEPT_VERSIONS }, (_, index) => ({
            id: `old_${index + 1}`,
            content: { old: index },
            number: index + 1,
            person: null,
            product_id: 'prod_1',
            subject: VersionSubject.Dish,
        }));
        const before = structuredClone(rows);
        const written = await keepVersions(scope, ['prod_1'], null);
        expect(rows).toHaveLength(KEPT_VERSIONS);
        expect(rows.some(({ id }) => id === 'old_1')).toBe(false);
        expect(rows.at(-1)?.number).toBe(KEPT_VERSIONS + 1);
        await takeBackVersions(scope, written);
        expect(
            rows.toSorted((one, other) => one.number - other.number),
        ).toEqual(before);
    });

    it('is taken back when the event cannot be sent', async () => {
        emit.mockRejectedValue(new Error('Invented fault'));
        await expect(keepVersions(scope, ['prod_1'], null)).rejects.toThrow(
            'Invented fault',
        );
        expect(rows).toEqual([]);
    });
});

describe('a version of another product', () => {
    it('holds a package with its dishes', async () => {
        product = { ...PRODUCT, type: { value: 'pakket' } };
        await keepVersions(scope, ['prod_1'], null);
        expect(rows[0]).toMatchObject({
            subject: 'package',
            content: {
                details: { price_rule: 'percent', value: 1000 },
                items: [{ product_id: 'prod_2', amount: 2, position: 0 }],
            },
        });
    });

    it.each(['keuzes', 'statiegeld'])(
        'is never made for the hidden product %s',
        async (handle) => {
            product = { ...PRODUCT, handle, type: null };
            await keepVersions(scope, ['prod_1'], null);
            expect(rows).toEqual([]);
            expect(emit).not.toHaveBeenCalled();
        },
    );
});
