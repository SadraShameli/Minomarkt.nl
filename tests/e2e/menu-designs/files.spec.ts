import { readFile } from 'node:fs/promises';

import { FlowTag } from '@minomarkt/tests/flows';
import type { Download, Page } from '@playwright/test';

import { expect } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { siteAddress } from '../pages/content.ts';
import { BoardSteps, DESIGN, fileName, ready, test } from './board-steps.ts';

const ENTRY = Buffer.from('PK\u0001\u0002', 'latin1');
const ENTRY_NAME_LENGTH = 28;
const ENTRY_NAME = 46;
const PICTURE_WIDTH = 16;
const PICTURE_HEIGHT = 20;
const REAL_FILE_MS = 60_000;
const PHOTO_FAULT = JSON.stringify({
    photo: 'Rol Noorderwind',
    text: 'de foto van Rol Noorderwind laadt niet.',
});
const BUNDLE = /^menu-mino-\d{4}-\d{2}-\d{2}\.zip$/;
const PAGE_BOX = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g;

const TWO_KINDS = `?selection=${DESIGN.Classic.address}:1,${DESIGN.Table.address}:grill,${DESIGN.Table.address}:kapsalon`;
const TWO_SCREENS = `?selection=${DESIGN.Creme.address}:grill,${DESIGN.Creme.address}:snacks`;
const GRILL = `menu-${DESIGN.Creme.address}-grill.png`;
const SNACKS = `menu-${DESIGN.Creme.address}-snacks.png`;

function namesInBundle(bundle: Buffer): string[] {
    const names: string[] = [];
    let place = bundle.indexOf(ENTRY);
    while (place !== -1) {
        const length = bundle.readUInt16LE(place + ENTRY_NAME_LENGTH);
        const start = place + ENTRY_NAME;
        names.push(bundle.toString('utf8', start, start + length));
        place = bundle.indexOf(ENTRY, start + length);
    }
    return names;
}

async function bytesOf(download: Download): Promise<Buffer> {
    return readFile(await download.path());
}

async function saved(
    page: Page,
    press: () => Promise<void>,
    timeout?: number,
): Promise<Download> {
    const waiting = page.waitForEvent('download', { timeout });
    await press();
    return waiting;
}

test(
    '3.1 and 3.4 everything comes in one bundle',
    { tag: FlowTag.MenuDesigns },
    async ({ staffBoard: board }) => {
        const asked = await board.pretendFiles(ready);
        await board.open();
        const download = await saved(board.page, () =>
            board.downloadButton(/^Download alles \(\d+\)/).click(),
        );
        expect(download.suggestedFilename()).toMatch(BUNDLE);
        const names = asked.map(fileName);
        expect(namesInBundle(await bytesOf(download))).toEqual(names);
        for (const { address } of [
            DESIGN.Table,
            DESIGN.GrillMenu,
            DESIGN.MenuCard,
            DESIGN.Trifold,
        ]) {
            expect(names).toContain(`menu-${address}.pdf`);
        }
        const forTv = [
            ...(await board.screenNames(DESIGN.Classic)),
            ...(await board.screenNames(DESIGN.Creme)),
        ];
        expect(names.filter((name) => name.endsWith('.png'))).toHaveLength(
            forTv.length,
        );
        await expect(
            board.message(`${names.length} bestanden gedownload`),
        ).toBeVisible();
    },
);

test('3.2 only what is on the receipt comes, as the chosen kinds', async ({
    staffBoard: board,
}) => {
    const asked = await board.pretendFiles(ready);
    await board.open(TWO_KINDS);
    await board.choosePrintKind('PNG');
    await expect(board.receipt).toContainText('1 PDF en 2 PNG');
    await saved(board.page, () => board.downloadButton('Download 3').click());
    const { address } = DESIGN.Table;
    expect(asked.map(fileName)).toEqual([
        `menu-${DESIGN.Classic.address}-1.png`,
        `menu-${address}-grill.png`,
        `menu-${address}-kapsalon.png`,
        `menu-${address}.pdf`,
    ]);
    expect(asked.at(-1)?.searchParams.get('screens')).toBe('grill,kapsalon');
    await expect(board.page).toHaveURL(/print=pdf(,|%2C)png/);

    await board.choosePrintKind('PDF');
    await board.choosePrintKind('PNG');
    await expect(
        board.receipt.getByRole('button', { exact: true, name: 'PNG' }),
    ).toHaveAttribute('aria-pressed', 'true');
});

test('2.1 the files are dark too', async ({ staffBoard: board }) => {
    const asked = await board.pretendFiles(ready);
    await board.open(`${TWO_SCREENS}&theme=dark`);
    await saved(board.page, () => board.downloadButton().first().click());
    expect(asked.map(fileName)).toEqual([
        GRILL.replace('.png', '-donker.png'),
        SNACKS.replace('.png', '-donker.png'),
    ]);
    expect(asked[0]?.searchParams.get('theme')).toBe('dark');
});

test('3.5 a stopped download saves what was ready', async ({
    staffBoard: board,
}) => {
    await board.pretendFiles((name) => (name === GRILL ? ready(name) : null));
    await board.open(TWO_SCREENS);
    const download = await saved(board.page, async () => {
        await board.downloadButton().first().click();
        await expect(board.receipt).toContainText('1 van 2 klaar');
        await board.unfoldReceipt();
        await expect(
            board.receipt.getByRole('button', { name: 'Donker' }),
        ).toBeDisabled();
        await board.downloadButton('Stoppen').click();
    });
    expect(download.suggestedFilename()).toBe(GRILL);
    await expect(board.downloadButton().first()).toBeVisible();
});

test('3.5 a download that is stopped at once saves nothing', async ({
    staffBoard: board,
}) => {
    await board.pretendFiles(() => null);
    await board.open(TWO_SCREENS);
    await board.downloadButton().first().click();
    await board.downloadButton('Stoppen').click();
    await expect(
        board.message('Gestopt, er is niets gedownload.'),
    ).toBeVisible();
});

test('3.6 the receipt names the photo, and only that file is made again', async ({
    staffBoard: board,
}) => {
    let isPhotoThere = false;
    const asked = await board.pretendFiles((name) =>
        name === SNACKS && !isPhotoThere
            ? { body: PHOTO_FAULT, status: 502 }
            : ready(name),
    );
    await board.open(TWO_SCREENS);
    const first = await saved(board.page, () =>
        board.downloadButton().first().click(),
    );
    expect(first.suggestedFilename()).toBe(GRILL);
    await expect(board.receipt).toContainText('Niet alles is gelukt');
    await expect(board.receipt).toContainText(
        'de foto van Rol Noorderwind laadt niet.',
    );

    isPhotoThere = true;
    asked.length = 0;
    const again = await saved(board.page, () =>
        board.downloadButton('Opnieuw proberen').click(),
    );
    expect(again.suggestedFilename()).toBe(SNACKS);
    expect(asked.map(fileName)).toEqual([SNACKS]);
});

test('without internet the receipt says so', async ({ staffBoard: board }) => {
    await board.open(TWO_SCREENS);
    await board.page.context().setOffline(true);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText('er is geen internet.');
    await board.page.context().setOffline(false);
});

test('a visitor signs in first and finds the receipt back', async ({
    page,
    staffPage,
}) => {
    const visitor = new BoardSteps(page);
    await visitor.open(TWO_SCREENS);
    await expect(visitor.downloadButton()).toHaveCount(0);
    await expect(
        visitor.receipt.getByRole('button', { name: 'Inloggen' }),
    ).toBeVisible();

    await staffPage.context().clearCookies({ name: '__Host-staff' });
    const staff = new BoardSteps(staffPage);
    await staff.signIn(TWO_SCREENS);
    await expect(staff.receipt).toContainText('2 gekozen');
});

test('who is signed out meanwhile is told', async ({ staffBoard: board }) => {
    await board.pretendFiles(() => ({ body: '{}', status: 401 }));
    await board.open(TWO_SCREENS);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText('je bent niet meer ingelogd.');
});

test('3.7 the screens of the last time come back', async ({
    staffBoard: board,
}) => {
    await board.pretendFiles(ready);
    await board.open(TWO_SCREENS);
    await saved(board.page, () => board.downloadButton().first().click());
    await board.open();
    await expect(board.receipt).toContainText('leeg');
    await board.unfoldReceipt();
    await board.receipt
        .getByRole('button', { name: 'Zelfde als vorige keer' })
        .click();
    await expect(board.receipt).toContainText('2 gekozen');
});

test.describe('from the render service', () => {
    test.beforeEach(({}, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The server makes the same file for every browser.',
        );
        test.setTimeout(3 * REAL_FILE_MS);
    });

    test('3.3 two pages are one PDF of the right paper', async ({
        staffBoard: board,
    }) => {
        const { address } = DESIGN.Table;
        await board.open(`?selection=${address}:grill,${address}:kapsalon`);
        const download = await saved(
            board.page,
            () => board.downloadButton("Download 2 pagina's").click(),
            REAL_FILE_MS,
        );
        expect(download.suggestedFilename()).toBe(`menu-${address}.pdf`);
        const pdf = (await bytesOf(download)).toString('latin1');
        const pages = [...pdf.matchAll(PAGE_BOX)].map(([, width, height]) => [
            Math.round(Number(width)),
            Math.round(Number(height)),
        ]);
        expect(pages).toHaveLength(2);
        for (const [width = 0, height = 0] of pages) {
            expect(Math.abs(width - 420)).toBeLessThanOrEqual(1);
            expect(Math.abs(height - 595)).toBeLessThanOrEqual(1);
        }
    });

    test('3.4 one TV screen is a picture under its own name', async ({
        staffBoard: board,
    }) => {
        await board.open(`?selection=${DESIGN.Creme.address}:grill`);
        const download = await saved(
            board.page,
            () => board.downloadButton().first().click(),
            REAL_FILE_MS,
        );
        expect(download.suggestedFilename()).toBe(GRILL);
        const picture = await bytesOf(download);
        expect([
            picture.readUInt32BE(PICTURE_WIDTH),
            picture.readUInt32BE(PICTURE_HEIGHT),
        ]).toEqual([3840, 2160]);
    });

    test('a made-up file is not there, and nothing for a visitor', async ({
        request,
        staffBoard: { page },
    }) => {
        for (const name of ['menu-bestaat-niet.pdf', 'iets-anders.png']) {
            const address = siteAddress(`/menu-bestanden/${name}`);
            const headers = { origin: new URL(address).origin };
            const answer = await page.request.get(address, { headers });
            expect(answer.status()).toBe(404);
            expect((await request.get(address, { headers })).status()).toBe(
                401,
            );
        }
    });
});
