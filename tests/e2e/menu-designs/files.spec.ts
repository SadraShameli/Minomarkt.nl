import { readFile } from 'node:fs/promises';

import type { Download, Page } from '@playwright/test';

import { expect } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { siteAddress } from '../pages/content.ts';
import {
    type BoardDesign,
    BoardSteps,
    DesignKind,
    fileName,
    ready,
    test,
} from './board-steps.ts';

const ENTRY = Buffer.from('PK\u0001\u0002', 'latin1');
const ENTRY_NAME_LENGTH = 28;
const ENTRY_NAME = 46;
const PICTURE_WIDTH = 16;
const PICTURE_HEIGHT = 20;
const REAL_FILE_MS = 60_000;
const PHOTO_FAULT = JSON.stringify({
    photo: 'Verzonnen rol',
    text: 'de foto van Verzonnen rol laadt niet.',
});
const BUNDLE = /^menu-mino-\d{4}-\d{2}-\d{2}\.zip$/;
const PAGE_BOX = /\/MediaBox\s*\[\s*0 [\d.]+ ([\d.]+) ([\d.]+)\s*\]/g;

interface TwoScreens {
    readonly first: string;
    readonly question: string;
    readonly second: string;
}

async function twoScreensOf(
    board: BoardSteps,
    design: BoardDesign,
): Promise<TwoScreens> {
    const { address } = design;
    await board.open();
    const [first, second] = await board.screenIds(design);
    return {
        first: `menu-${address}-${first}.png`,
        question: `?keuze=${address}:${first},${address}:${second}`,
        second: `menu-${address}-${second}.png`,
    };
}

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

test('3.1 and 3.4 everything comes in one bundle', async ({
    designOf,
    staffBoard: board,
}) => {
    const asked = await board.pretendFiles(ready);
    await board.open();
    const download = await saved(board.page, () =>
        board.downloadButton(/^Download alles \(\d+\)/).click(),
    );
    expect(download.suggestedFilename()).toMatch(BUNDLE);
    const names = asked.map(fileName);
    expect(namesInBundle(await bytesOf(download))).toEqual(names);
    for (const { address } of [
        designOf(DesignKind.Table),
        designOf(DesignKind.GrillMenu),
        designOf(DesignKind.MenuCard),
        designOf(DesignKind.Trifold),
    ]) {
        expect(names).toContain(`menu-${address}.pdf`);
    }
    const forTv = [
        ...(await board.screenNames(designOf(DesignKind.Classic))),
        ...(await board.screenNames(designOf(DesignKind.Creme))),
    ];
    const ofTv = [DesignKind.Classic, DesignKind.Creme].map(
        (kind) => `menu-${designOf(kind).address}-`,
    );
    expect(
        names.filter((name) => ofTv.some((start) => name.startsWith(start))),
    ).toHaveLength(forTv.length);
    await expect(
        board.message(`${names.length} bestanden gedownload`),
    ).toBeVisible();
});

test('3.2 only what is on the receipt comes, as the chosen kinds', async ({
    designOf,
    staffBoard: board,
}) => {
    const asked = await board.pretendFiles(ready);
    const { address } = designOf(DesignKind.Table);
    const classic = designOf(DesignKind.Classic).address;
    await board.open(
        `?keuze=${classic}:1,${address}:grill,${address}:kapsalon`,
    );
    await board.choosePrintKind('PNG');
    await expect(board.receipt).toContainText('1 PDF en 2 PNG');
    await saved(board.page, () => board.downloadButton('Download 3').click());
    expect(asked.map(fileName)).toEqual([
        `menu-${classic}-1.png`,
        `menu-${address}-grill.png`,
        `menu-${address}-kapsalon.png`,
        `menu-${address}.pdf`,
    ]);
    expect(asked.at(-1)?.searchParams.get('screens')).toBe('grill,kapsalon');
    await expect(board.page).toHaveURL(/bestand=pdf(,|%2C)png/);

    await board.choosePrintKind('PDF');
    await board.choosePrintKind('PNG');
    await expect(
        board.receipt.getByRole('button', { exact: true, name: 'PNG' }),
    ).toHaveAttribute('aria-pressed', 'true');
});

test('2.1 the files are dark too', async ({ designOf, staffBoard: board }) => {
    const { first, question, second } = await twoScreensOf(
        board,
        designOf(DesignKind.Creme),
    );
    const asked = await board.pretendFiles(ready);
    await board.open(`${question}&thema=donker`);
    await saved(board.page, () => board.downloadButton().first().click());
    expect(asked.map(fileName)).toEqual([
        first.replace('.png', '-donker.png'),
        second.replace('.png', '-donker.png'),
    ]);
    expect(asked[0]?.searchParams.get('theme')).toBe('dark');
});

test('3.5 a stopped download saves what was ready', async ({
    designOf,
    staffBoard: board,
}) => {
    const { first, question } = await twoScreensOf(
        board,
        designOf(DesignKind.Creme),
    );
    await board.pretendFiles((name) => (name === first ? ready(name) : null));
    await board.open(question);
    const download = await saved(board.page, async () => {
        await board.downloadButton().first().click();
        await expect(board.receipt).toContainText('1 van 2 klaar');
        await board.unfoldReceipt();
        await expect(
            board.receipt.getByRole('button', { name: 'Donker' }),
        ).toBeDisabled();
        await board.downloadButton('Stoppen').click();
    });
    expect(download.suggestedFilename()).toBe(first);
    await expect(board.downloadButton().first()).toBeVisible();
});

test('3.5 a download that is stopped at once saves nothing', async ({
    designOf,
    staffBoard: board,
}) => {
    const { question } = await twoScreensOf(board, designOf(DesignKind.Creme));
    await board.pretendFiles(() => null);
    await board.open(question);
    await board.downloadButton().first().click();
    await board.downloadButton('Stoppen').click();
    await expect(
        board.message('Gestopt, er is niets gedownload.'),
    ).toBeVisible();
});

test('3.6 the receipt names the photo, and only that file is made again', async ({
    designOf,
    staffBoard: board,
}) => {
    const { first, question, second } = await twoScreensOf(
        board,
        designOf(DesignKind.Creme),
    );
    let isPhotoThere = false;
    const asked = await board.pretendFiles((name) =>
        name === second && !isPhotoThere
            ? { body: PHOTO_FAULT, status: 502 }
            : ready(name),
    );
    await board.open(question);
    const download = await saved(board.page, () =>
        board.downloadButton().first().click(),
    );
    expect(download.suggestedFilename()).toBe(first);
    await expect(board.receipt).toContainText('Niet alles is gelukt');
    await expect(board.receipt).toContainText(
        'de foto van Verzonnen rol laadt niet.',
    );
    await expect(async () => {
        await board.page
            .getByRole('region', { name: 'Meldingen' })
            .getByRole('button', { name: 'Sluiten' })
            .first()
            .click({ timeout: 1000 });
        await expect(board.message(/./)).toHaveCount(0, { timeout: 1000 });
    }).toPass();

    isPhotoThere = true;
    asked.length = 0;
    const again = await saved(board.page, () =>
        board.downloadButton('Opnieuw proberen').click(),
    );
    expect(again.suggestedFilename()).toBe(second);
    expect(asked.map(fileName)).toEqual([second]);
});

test('without internet the receipt says so', async ({
    designOf,
    staffBoard: board,
}) => {
    const { question } = await twoScreensOf(board, designOf(DesignKind.Creme));
    await board.open(question);
    await board.page.context().setOffline(true);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText('er is geen internet.');
    await board.page.context().setOffline(false);
});

test('a visitor signs in first and finds the receipt back', async ({
    designOf,
    page,
    staffPage,
}) => {
    const visitor = new BoardSteps(page);
    const { question } = await twoScreensOf(
        visitor,
        designOf(DesignKind.Creme),
    );
    await visitor.open(question);
    await expect(visitor.downloadButton()).toHaveCount(0);
    await expect(
        visitor.receipt.getByRole('button', { name: 'Inloggen' }),
    ).toBeVisible();

    await staffPage.context().clearCookies({ name: '__Host-staff' });
    const staff = new BoardSteps(staffPage);
    await staff.signIn(question);
    await expect(staff.receipt).toContainText('2 gekozen');
});

test('who is signed out meanwhile is told', async ({
    designOf,
    staffBoard: board,
}) => {
    const { question } = await twoScreensOf(board, designOf(DesignKind.Creme));
    await board.pretendFiles(() => ({ body: '{}', status: 401 }));
    await board.open(question);
    await board.downloadButton().first().click();
    await expect(board.receipt).toContainText('je bent niet meer ingelogd.');
});

test('3.7 the screens of the last time come back', async ({
    designOf,
    staffBoard: board,
}) => {
    const { question } = await twoScreensOf(board, designOf(DesignKind.Creme));
    await board.pretendFiles(ready);
    await board.open(question);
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
        designOf,
        staffBoard: board,
    }) => {
        const { address } = designOf(DesignKind.Table);
        await board.open(`?keuze=${address}:grill,${address}:kapsalon`);
        const download = await saved(
            board.page,
            () => board.downloadButton('Download 2 pagina’s').click(),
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
        designOf,
        staffBoard: board,
    }) => {
        const design = designOf(DesignKind.Creme);
        const { first } = await twoScreensOf(board, design);
        const [id] = await board.screenIds(design);
        await board.open(`?keuze=${design.address}:${id}`);
        const download = await saved(
            board.page,
            () => board.downloadButton().first().click(),
            REAL_FILE_MS,
        );
        expect(download.suggestedFilename()).toBe(first);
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
