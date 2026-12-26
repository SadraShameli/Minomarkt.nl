import { readFile } from 'node:fs/promises';

import type { Download, Page } from '@playwright/test';

import { FlowTag } from '../../flows.ts';
import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { BoardSteps, DESIGN, fileName, ready } from './board-steps.ts';

const ENTRY = Buffer.from('PK\u0001\u0002', 'latin1');
const ENTRY_NAME_LENGTH = 28;
const ENTRY_NAME = 46;
const PICTURE_WIDTH = 16;
const PICTURE_HEIGHT = 20;
const REAL_FILE_MS = 60_000;
const PHOTO_FAULT = JSON.stringify({
    photo: 'Rol Noorderwind',
    reason: 'photo',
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

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test(
    '3.1 and 3.4 everything comes in one bundle',
    { tag: FlowTag.MenuDesigns },
    async ({ page }) => {
        const board = new BoardSteps(page);
        const asked = await board.pretendFiles(ready);
        await board.open();
        const download = await saved(page, () =>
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
    page,
}) => {
    const board = new BoardSteps(page);
    const asked = await board.pretendFiles(ready);
    await board.open(TWO_KINDS);
    await board.choosePrintKind('PNG');
    await expect(board.receipt).toContainText('1 PDF en 2 PNG');
    await saved(page, () => board.downloadButton('Download 3').click());
    const { address } = DESIGN.Table;
    expect(asked.map(fileName)).toEqual([
        `menu-${DESIGN.Classic.address}-1.png`,
        `menu-${address}-grill.png`,
        `menu-${address}-kapsalon.png`,
        `menu-${address}.pdf`,
    ]);
    expect(asked.at(-1)?.searchParams.get('screens')).toBe('grill,kapsalon');
    await expect(page).toHaveURL(/print=pdf(,|%2C)png/);

    await board.choosePrintKind('PDF');
    await board.choosePrintKind('PNG');
    await expect(
        board.receipt.getByRole('button', { exact: true, name: 'PNG' }),
    ).toHaveAttribute('aria-pressed', 'true');
});

test('2.1 the files are dark too', async ({ page }) => {
    const board = new BoardSteps(page);
    const asked = await board.pretendFiles(ready);
    await board.open(`${TWO_SCREENS}&theme=dark`);
    await saved(page, () => board.downloadButton().first().click());
    expect(asked.map(fileName)).toEqual([
        GRILL.replace('.png', '-donker.png'),
        SNACKS.replace('.png', '-donker.png'),
    ]);
    expect(asked[0]?.searchParams.get('theme')).toBe('dark');
});

test('3.5 a stopped download saves what was ready', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.pretendFiles((name) => (name === GRILL ? ready(name) : null));
    await board.open(TWO_SCREENS);
    const download = await saved(page, async () => {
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
    page,
}) => {
    const board = new BoardSteps(page);
    await board.pretendFiles(() => null);
    await board.open(TWO_SCREENS);
    await board.downloadButton().first().click();
    await board.downloadButton('Stoppen').click();
    await expect(
        board.message('Gestopt, er is niets gedownload.'),
    ).toBeVisible();
});

test('3.6 the receipt names the photo, and only that file is made again', async ({
    page,
}) => {
    const board = new BoardSteps(page);
    let isPhotoThere = false;
    const asked = await board.pretendFiles((name) =>
        name === SNACKS && !isPhotoThere
            ? { body: PHOTO_FAULT, status: 502 }
            : ready(name),
    );
    await board.open(TWO_SCREENS);
    const first = await saved(page, () =>
        board.downloadButton().first().click(),
    );
    expect(first.suggestedFilename()).toBe(GRILL);
    await expect(board.receipt).toContainText('Niet alles is gelukt');
    await expect(board.receipt).toContainText(
        'de foto van Rol Noorderwind laadt niet.',
    );

    isPhotoThere = true;
    asked.length = 0;
    const again = await saved(page, () =>
        board.downloadButton('Opnieuw proberen').click(),
    );
    expect(again.suggestedFilename()).toBe(SNACKS);
    expect(asked.map(fileName)).toEqual([SNACKS]);
});

test('without internet the receipt says so', async ({ context, page }) => {
    const board = new BoardSteps(page);
    await board.open(TWO_SCREENS);
    await context.setOffline(true);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText('er is geen internet.');
    await context.setOffline(false);
});

test('a visitor who makes too many files is told', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.pretendFiles(() => ({ body: '{}', status: 429 }));
    await board.open(TWO_SCREENS);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText(
        'je hebt in korte tijd veel bestanden gemaakt.',
    );
});

test('3.7 the screens of the last time come back', async ({ page }) => {
    const board = new BoardSteps(page);
    await board.pretendFiles(ready);
    await board.open(TWO_SCREENS);
    await saved(page, () => board.downloadButton().first().click());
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

    test('3.3 two pages are one PDF of the right paper', async ({ page }) => {
        const board = new BoardSteps(page);
        const { address } = DESIGN.Table;
        await board.open(
            `?selection=${address}:grill,${address}:kapsalon`,
        );
        const download = await saved(
            page,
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
        page,
    }) => {
        const board = new BoardSteps(page);
        await board.open();
        await board.goToScreen(DESIGN.Creme, /Schalen/);
        await board.view(DESIGN.Creme);
        const download = await saved(
            page,
            () =>
                board.viewer
                    .getByRole('button', { name: 'Download PNG' })
                    .click(),
            REAL_FILE_MS,
        );
        expect(download.suggestedFilename()).toBe(GRILL);
        const picture = await bytesOf(download);
        expect([
            picture.readUInt32BE(PICTURE_WIDTH),
            picture.readUInt32BE(PICTURE_HEIGHT),
        ]).toEqual([3840, 2160]);
    });

    test('a made-up file is not there', async ({ request }) => {
        for (const name of ['menu-bestaat-niet.pdf', 'iets-anders.png']) {
            const answer = await request.get(`/menu-bestanden/${name}`);
            expect(answer.status()).toBe(404);
        }
    });
});
