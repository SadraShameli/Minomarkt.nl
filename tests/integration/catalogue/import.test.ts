import { ProductStatus } from '@medusajs/framework/utils';
import { exportDishes } from '@minomarkt/medusa/src/workflows/catalogue/export-dishes';
import {
    importDishes,
    type ImportedDishes,
} from '@minomarkt/medusa/src/workflows/catalogue/import-dishes';
import {
    ImportResult,
    lookAtImport,
} from '@minomarkt/medusa/src/workflows/catalogue/look-at-import';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { readDishChoices } from '@minomarkt/medusa/src/workflows/catalogue/read/read-dish-choices';
import { readDishList } from '@minomarkt/medusa/src/workflows/catalogue/read/read-dishes';
import { saveDish } from '@minomarkt/medusa/src/workflows/catalogue/save-dish';
import type { DishChange } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import {
    readDishContent,
    readDishContents,
} from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    dishesOf,
    makeCategory,
    makeGroup,
    makeOwner,
    problemOf,
    signIn,
} from './catalogue.ts';

const MANY = 100;
const LONG = 600_000;

let shop: StartedShop;
let owner: StaffPerson;
let categoryId: string;

function run(file: string, lookKey: string): Promise<ImportedDishes> {
    return importDishes(shop.scope)
        .run({ input: { ...actOf(owner), file, lookKey } })
        .then(({ result }) => result);
}

async function lookAndRun(file: string): Promise<ImportedDishes> {
    const { key, rows } = await lookAtImport(shop.scope, { file });
    if (key === null) {
        throw new Error(`The file is not ready: ${JSON.stringify(rows)}`);
    }
    return run(file, key);
}

async function makeDish(change: DishChange = {}): Promise<string> {
    const { result } = await saveDish(shop.scope).run({
        input: {
            ...actOf(owner),
            change: {
                category_ids: [categoryId],
                price_cents: 950,
                title: 'Verzonnen gerecht',
                vat_class: VatClass.Low,
                ...change,
            },
            productId: null,
            version: null,
        },
    });
    return result.productId;
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    categoryId = await makeCategory(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('an exported file', () => {
    it('changes nothing when it is imported again', async () => {
        await makeDish({
            description: 'Regel één\nRegel; twee',
            title: '=1+1',
        });
        const file = await exportDishes(shop.scope);
        expect(file).toContain("'=1+1");
        const { key, rows } = await lookAtImport(shop.scope, { file });
        expect(key).toBeNull();
        expect(
            rows.every(({ result }) => result === ImportResult.Unchanged),
        ).toBe(true);
    });
});

describe('the content of many dishes', () => {
    it('is the same as of each dish alone', async () => {
        const ids = [
            await makeDish({ price_cents: 450, title: 'Eerste' }),
            await makeDish({ title: 'Tweede', vat_class: VatClass.High }),
        ];
        const contents = await readDishContents(shop.scope, ids);
        expect([...contents.keys()].toSorted()).toEqual(ids.toSorted());
        for (const id of ids) {
            expect(contents.get(id)).toEqual(
                await readDishContent(shop.scope, id),
            );
        }
        expect(contents.get(ids[0] ?? '')).toMatchObject({
            price_cents: 450,
            title: 'Eerste',
            vat_class: VatClass.Low,
        });
    });

    it('is refused when a dish is gone', async () => {
        await expect(
            readDishContents(shop.scope, [await makeDish(), 'prod_gone']),
        ).rejects.toThrow();
    });
});

describe('looking at a file', () => {
    it('tells what is new, changed and wrong and writes nothing', async () => {
        const id = await makeDish();
        const before = await readDishContent(shop.scope, id);
        const count = (await readDishList(shop.scope)).length;
        const { key, rows } = await lookAtImport(shop.scope, {
            file: [
                'Id;Webadres;Naam;Prijs;Status',
                `${id};${before.handle};Ander gerecht;9,50;Concept`,
                `;nieuw-${crypto.randomUUID()};Nieuw gerecht;4,50;Online`,
                `;fout-${crypto.randomUUID()};;4,50;Concept`,
            ].join('\n'),
        });
        expect(key).toBeNull();
        expect(rows.map(({ number, result }) => [number, result])).toEqual([
            [2, ImportResult.Changed],
            [3, ImportResult.New],
            [4, ImportResult.Wrong],
        ]);
        expect(rows[0]?.changes).toEqual([
            { column: 'Naam', from: before.title, to: 'Ander gerecht' },
        ]);
        expect(rows[1]?.notes).toHaveLength(1);
        expect(rows[2]?.faults).toMatchObject([{ column: 'Naam' }]);
        expect(await readDishContent(shop.scope, id)).toEqual(before);
        expect(await readDishList(shop.scope)).toHaveLength(count);
    });

    it('refuses to put a dish online without what it needs', async () => {
        const { result } = await saveDish(shop.scope).run({
            input: {
                ...actOf(owner),
                change: { title: 'Zonder prijs' },
                productId: null,
                version: null,
            },
        });
        const { rows } = await lookAtImport(shop.scope, {
            file: `Id;Status\n${result.productId};Online\n`,
        });
        expect(rows[0]?.faults.map(({ column }) => column)).toEqual([
            'Btw-tarief',
            'Prijs',
            'Categorieën',
        ]);
    });

    it('puts a dish online without a question about allergens', async () => {
        const id = await makeDish();
        const { rows } = await lookAtImport(shop.scope, {
            file: `Id;Status\n${id};Online\n`,
        });
        expect(rows[0]).toMatchObject({
            notes: [],
            result: ImportResult.Changed,
        });
    });
});

describe('importing', () => {
    it('makes drafts and saves fields, groups and stock', async () => {
        const id = await makeDish();
        const { choiceIds, groupId } = await makeGroup(shop.scope, [1, 2]);
        const name = `Groep ${crypto.randomUUID()}`;
        await choicesOf(shop.scope).updateChoiceGroups({
            id: groupId,
            staff_name: name,
        });
        const address = `nieuw-${crypto.randomUUID()}`;
        const { handle } = await readDishContent(shop.scope, id);
        const imported = await lookAndRun(
            [
                'Id;Webadres;Naam;Prijs;Status;Voorraad;Keuzegroepen',
                `${id};${handle};Soep;9,75;Concept;8;${name}`,
                `;${address};Nieuwe soep;4,50;Online;3;${name}`,
            ].join('\n'),
        );
        expect(imported).toEqual({ changed: 1, made: 1 });
        expect(await readDishContent(shop.scope, id)).toMatchObject({
            choice_groups: [{ group_id: groupId }],
            price_cents: 975,
            title: 'Soep',
        });
        const made = (await readDishList(shop.scope)).find(
            (dish) => dish.address === address,
        );
        expect(made?.status).toBe(ProductStatus.DRAFT);
        const { groups } = await readDishChoices(shop.scope, made?.id ?? '');
        expect(groups[0]?.choices.map((choice) => choice.id)).toEqual(
            choiceIds,
        );
        const file = await exportDishes(shop.scope);
        const { rows } = await lookAtImport(shop.scope, { file });
        expect(rows.flatMap(({ changes }) => changes)).toEqual([]);
    });

    it('never puts back a number that was sold since the export', async () => {
        const id = await makeDish();
        await lookAndRun(`Id;Voorraad\n${id};10\n`);
        const seen = 'Voorraad in dit bestand bij het maken';
        const fileWith = (stock: string): string =>
            `Id;Voorraad;${seen}\n${id};${stock};10\n`;
        await lookAndRun(`Id;Voorraad\n${id};7\n`);
        const { rows } = await lookAtImport(shop.scope, {
            file: fileWith('10'),
        });
        expect(rows[0]?.result).toBe(ImportResult.Unchanged);
        const typed = await lookAtImport(shop.scope, { file: fileWith('15') });
        expect(typed.rows[0]).toMatchObject({
            changes: [{ column: 'Voorraad', from: '7', to: '15' }],
            notes: [expect.stringContaining('was 10') as unknown],
            result: ImportResult.Changed,
        });
    });

    it('refuses a key of an earlier state', async () => {
        const id = await makeDish();
        const file = `Id;Prijs\n${id};12,00\n`;
        const { key } = await lookAtImport(shop.scope, { file });
        await saveDish(shop.scope).run({
            input: {
                ...actOf(owner),
                change: { title: 'Intussen anders' },
                productId: id,
                version: await readLastVersionId(shop.scope, id),
            },
        });
        const problem = await problemOf(run(file, key ?? ''));
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
        expect((await readDishContent(shop.scope, id)).price_cents).toBe(950);
    });

    it(
        'changes all rows or none, also when row 100 fails',
        async () => {
            const addresses = Array.from(
                { length: MANY },
                (_, place) => `veel-${place}-${crypto.randomUUID()}`,
            );
            const fileWith = (price: string): string =>
                [
                    'Webadres;Naam;Prijs',
                    ...addresses.map((address) => `${address};Veel;${price}`),
                ].join('\n');
            const pricesNow = async () => {
                const dishes = await readDishList(shop.scope);
                const contents = await Promise.all(
                    dishes
                        .filter(({ address }) => addresses.includes(address))
                        .map(({ id }) => readDishContent(shop.scope, id)),
                );
                return contents.map(({ price_cents }) => price_cents);
            };
            expect(await lookAndRun(fileWith('5,00'))).toEqual({
                changed: 0,
                made: MANY,
            });

            const service = dishesOf(shop.scope);
            const write = service.createCatalogueVersions.bind(service);
            let written = 0;
            const versions = vi
                .spyOn(service, 'createCatalogueVersions')
                .mockImplementation((...input: Parameters<typeof write>) => {
                    written += 1;
                    if (written === MANY) {
                        throw new Error('The invented fault of row 100');
                    }
                    return write(...input);
                });
            try {
                await expect(lookAndRun(fileWith('6,00'))).rejects.toThrow(
                    'The invented fault of row 100',
                );
            } finally {
                versions.mockRestore();
            }
            expect(written).toBe(MANY);
            const kept = await pricesNow();
            expect(kept).toHaveLength(MANY);
            expect(new Set(kept)).toEqual(new Set([500]));

            expect(await lookAndRun(fileWith('6,00'))).toEqual({
                changed: MANY,
                made: 0,
            });
            expect(new Set(await pricesNow())).toEqual(new Set([600]));
        },
        LONG,
    );
});

describe('the addresses', () => {
    it('are for the owner alone', async () => {
        const [asOwner, asStaff] = await Promise.all([
            signIn(shop, Role.Owner),
            signIn(shop, Role.Staff),
        ]);
        const id = await makeDish();
        const file = `Id;Prijs\n${id};7,25\n`;
        const path = '/admin/shop/dishes/import';
        const refused = await asStaff('POST', `${path}/look`, { file });
        expect(refused.status).toBeGreaterThanOrEqual(400);
        const { answer, status } = await asOwner('POST', `${path}/look`, {
            file,
        });
        expect(status).toBe(200);
        expect(answer).toMatchObject({
            key: expect.any(String) as unknown,
            rows: [{ dishId: id, result: ImportResult.Changed }],
        });
        const { key } = await lookAtImport(shop.scope, { file });
        const done = await asOwner('POST', path, { file, key });
        expect(done).toEqual({
            answer: { changed: 1, made: 0 },
            status: 200,
        });
    });
});
