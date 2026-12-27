import type { Locator } from '@playwright/test';
import { z } from 'zod';

import { FlowTag } from '@minomarkt/tests/flows';
import { dashboard } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    type CataloguePage,
    changeWholeShop,
    expect,
    type OwnDish,
    ownName,
    read,
    test,
} from '../pages/catalogue.ts';

const EXPORT = '/admin/shop/dishes/export';
const BORDER = ';';
const PHONE = { height: 844, width: 390 };
const ONE_LOOK_MS = 15_000;
const LONGEST_LOOK_MS = 60_000;

const Dishes = z.object({
    dishes: z.array(z.object({ address: z.string(), id: z.string() })),
});

type Row = Readonly<Record<string, string>>;

changeWholeShop();

async function exportRows(
    { page }: CataloguePage,
    dishes: readonly OwnDish[],
): Promise<{ readonly rows: readonly Row[]; readonly titles: string[] }> {
    let file = '';
    await expect(async () => {
        const answer = await page.request.get(dashboard(EXPORT));
        expect(answer.ok()).toBe(true);
        file = await answer.text();
    }).toPass({ timeout: LONGEST_LOOK_MS });
    const lines = file
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((line) => line.split(BORDER));
    const titles = lines[0] ?? [];
    const rows = dishes.map(({ id }) => {
        const cells = lines.find(([first]) => first === id) ?? [];
        expect(cells).toHaveLength(titles.length);
        return Object.fromEntries(
            titles.map((title, place) => [title, cells[place] ?? '']),
        );
    });
    return { rows, titles };
}

function toFile(titles: readonly string[], rows: readonly Row[]): string {
    return [
        titles.join(BORDER),
        ...rows.map((row) =>
            titles.map((title) => row[title] ?? '').join(BORDER),
        ),
    ].join('\r\n');
}

async function chooseFile(window: Locator, text: string): Promise<void> {
    await window.getByLabel('Kies een bestand').setInputFiles({
        buffer: Buffer.from(text),
        mimeType: 'text/csv',
        name: 'gerechten.csv',
    });
}

async function openImport(owner: CataloguePage): Promise<Locator> {
    await owner.open('/products');
    await owner.page.getByRole('button', { name: 'Importeren' }).click();
    return owner.page.getByRole('dialog', { name: 'Importeren' });
}

async function lookAt(
    window: Locator,
    file: string,
    amounts: string,
): Promise<void> {
    await expect(async () => {
        await chooseFile(window, file);
        await expect(
            window.getByRole('status').filter({ hasText: 'hetzelfde.' }),
        ).toHaveText(amounts, { timeout: ONE_LOOK_MS });
    }).toPass({ timeout: LONGEST_LOOK_MS });
}

test(
    'scenario 27: the owner first reads on a phone what an import changes',
    { tag: FlowTag.EverydayChanges },
    async ({ make, owner }) => {
        const dishes = [await make.dish(), await make.dish()];
        const { rows, titles } = await exportRows(owner, dishes);
        const name = ownName('Verzonnen uit een bestand');
        const address = name.toLowerCase().replaceAll(' ', '-');
        const [first = {}, second = {}] = rows;
        await owner.page.setViewportSize(PHONE);
        const window = await openImport(owner);
        await lookAt(
            window,
            toFile(titles, [
                { ...first, Prijs: '12,34' },
                second,
                {
                    ...second,
                    Id: '',
                    Naam: name,
                    Productnummer: '',
                    Status: 'Concept',
                    Webadres: address,
                },
            ]),
            '0 fout. 1 nieuw. 1 gewijzigd. 1 hetzelfde.',
        );
        await expect(window).toContainText('Prijs: 10,00 wordt 12,34');
        await expect(window).toContainText(`Naam: ${name}`);
        await expectAccessible(owner.page);
        expect(
            await window.evaluate(
                (dialog) => dialog.scrollWidth - dialog.clientWidth,
            ),
        ).toBeLessThanOrEqual(0);
        const [changed] = dishes;
        if (changed === undefined) {
            throw new Error('The dish of the import was not made.');
        }
        expect((await make.readDish(changed.id)).dish.price_cents).toBe(1000);

        await expect(async () => {
            await window
                .getByRole('button', { name: '2 gerechten opslaan' })
                .click();
            await expect(
                owner.says('Opgeslagen: 1 nieuw en 1 gewijzigd.'),
            ).toBeVisible({ timeout: ONE_LOOK_MS });
        }).toPass({ timeout: LONGEST_LOOK_MS });
        const { dishes: listed } = await read(
            owner.page,
            '/admin/shop/dishes',
            Dishes,
        );
        const id = listed.find((dish) => dish.address === address)?.id ?? '';
        expect(id).not.toBe('');
        make.keep(`/admin/products/${id}`);
        expect((await make.readDish(id)).dish.status).toBe('draft');
        expect((await make.readDish(changed.id)).dish.price_cents).toBe(1234);
    },
);

test(
    'scenarios 9 and 28: with one wrong row nothing of the file is saved',
    {
        annotation: {
            description:
                '28, a row that fails while saving: tests/integration/catalogue/import.test.ts',
            type: 'scenario in an integration test',
        },
    },
    async ({ make, owner }) => {
        const dish = await make.dish();
        const draft = await make.dish({
            change: { vat_class: undefined },
            isPublished: false,
        });
        const { rows, titles } = await exportRows(owner, [dish, draft]);
        const [first = {}, second = {}] = rows;
        const window = await openImport(owner);
        await lookAt(
            window,
            toFile(titles, [
                { ...first, Prijs: '12,34' },
                { ...second, Status: 'Online' },
            ]),
            '1 fout. 0 nieuw. 1 gewijzigd. 0 hetzelfde.',
        );
        await expect(window).toContainText('Btw-tarief: dit is nog leeg');
        await expect(window).toContainText(
            'Verbeter eerst de foute rijen in je bestand en kies het opnieuw.',
        );
        await expect(
            window.getByRole('button', { name: /opslaan/ }),
        ).toHaveCount(0);
        expect((await make.readDish(dish.id)).dish.price_cents).toBe(1000);
        expect((await make.readDish(draft.id)).dish.status).toBe('draft');
    },
);

test('scenario 29: an exported file changes nothing', async ({
    make,
    owner,
}) => {
    const dishes = [await make.dish(), await make.dish()];
    const { rows, titles } = await exportRows(owner, dishes);
    const window = await openImport(owner);
    await lookAt(
        window,
        toFile(titles, rows),
        '0 fout. 0 nieuw. 0 gewijzigd. 2 hetzelfde.',
    );
    await expect(window).toContainText('Er verandert niets.');
});

test('a file with an unknown column is refused with its name', async ({
    owner,
}) => {
    const window = await openImport(owner);
    await chooseFile(window, 'Id;Verzonnen kolom\r\n;iets');
    await expect(window.getByRole('alert')).toContainText('Verzonnen kolom');
});
