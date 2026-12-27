import type { ReceiptData } from '@minomarkt/shared/shapes/receipt';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConnectorError } from '~/connector-error';
import { EscPosPrinter } from '~/esc-pos-printer';
import type { ReceiptDrawing } from '~/receipt-drawing';

import { inventPicture, JOB } from './samples';

const COLUMNS = 48;
const CUT = Buffer.from([0x1d, 0x56, 0x00]);
const START_LENGTH = 5;
const PICTURE_BYTES =
    '1b401d7630000100080080000000000000000a0d0a0a0a';
const DISH = { amount: '€10,00', meta: [], name: 'Soep', qty: 1 };

const drawing = {
    picture: vi.fn<ReceiptDrawing['picture']>(),
    requireBrowser: vi.fn<ReceiptDrawing['requireBrowser']>(),
};

function printerWith(isCut: boolean): EscPosPrinter {
    return new EscPosPrinter(
        new URL('tcp://printer.example.test'),
        isCut,
        drawing as unknown as ReceiptDrawing,
    );
}

async function bytesWith(
    data: Partial<ReceiptData>,
    isCut = false,
): Promise<string> {
    const { bytes } = await printerWith(isCut).prepare({
        ...JOB,
        data: { ...JOB.data, ...data },
    });
    return bytes.toString('hex');
}

beforeEach(() => {
    vi.resetAllMocks();
    drawing.picture.mockResolvedValue(inventPicture(1, 1, () => 0));
});

async function linesOf(note = ''): Promise<string[]> {
    const { bytes } = await printerWith(false).prepare({
        ...JOB,
        data: { ...JOB.data, note },
    });
    return bytes.subarray(START_LENGTH).toString('latin1').split('\n');
}

describe('a receipt for a receipt printer', () => {
    it('holds the dish, its choice and the total', async () => {
        const lines = await linesOf();
        expect(lines).toEqual(
            expect.arrayContaining([
                '#1024',
                '2x Verzonnen soep',
                '  Saus: Knoflook',
                expect.stringMatching(/^Totaal: .10,00$/),
            ]),
        );
    });

    it('breaks a long note at a space', async () => {
        const lines = await linesOf('graag zonder ui '.repeat(10).trim());
        for (const line of lines) {
            expect(line.length).toBeLessThanOrEqual(COLUMNS);
        }
    });

    it('never passes on a command to the printer', async () => {
        const lines = await linesOf('snij\u001Dhier\0af');
        expect(lines).toContain('snijhieraf');
    });

    it('prints no sign for the direction of a text', async () => {
        const lines = await linesOf('\u2068zonder ui\u2069');
        expect(lines).toContain('zonder ui');
    });

    it('is cut only when that is asked', async () => {
        const [kept, cut] = await Promise.all(
            [false, true].map((isCut) => printerWith(isCut).prepare(JOB)),
        );
        expect(kept?.bytes.subarray(-CUT.length).equals(CUT)).toBe(false);
        expect(cut?.bytes.subarray(-CUT.length).equals(CUT)).toBe(true);
    });

    it('is refused on A4', async () => {
        await expect(
            printerWith(false).prepare({ ...JOB, layout: PaperLayout.A4 }),
        ).rejects.toMatchObject({ name: 'ConnectorError' });
    });
});

describe('a letter that the printer does not have', () => {
    const receipts: [string, Partial<ReceiptData>][] = [
        ['note in Arabic', { note: 'بدون مكسرات' }],
        ['note in Ukrainian', { note: 'без горіхів' }],
        ['note with an emoji', { note: 'geen 🥜' }],
        ['Polish name', { rows: [{ label: 'Naam', value: 'Łucja' }] }],
        ['Turkish dish', { items: [{ ...DISH, name: 'Şiş' }] }],
        [
            'Persian choice',
            { items: [{ ...DISH, meta: [{ key: 'Saus', value: 'سیر' }] }] },
        ],
    ];

    it.each(receipts)('makes the receipt a picture: %s', async (_, data) => {
        expect(await bytesWith(data)).toBe(PICTURE_BYTES);
    });

    it('is no reason to leave out the cut', async () => {
        expect(await bytesWith({ note: 'без горіхів' }, true)).toBe(
            `${PICTURE_BYTES}${CUT.toString('hex')}`,
        );
    });

    it('never prints without its picture', async () => {
        const fault = new ConnectorError('Geen tekening');
        drawing.picture.mockRejectedValue(fault);
        await expect(bytesWith({ note: 'без горіхів' })).rejects.toBe(fault);
    });

    it.each(['Zonder ui?', 'é ö ß ç €', '\u2068zonder ui\u2069'])(
        'does not stand in %s, which stays text',
        async (note) => {
            await bytesWith({ note });
            expect(drawing.picture).not.toHaveBeenCalled();
        },
    );
});

it('takes no work on a computer that cannot draw', async () => {
    drawing.requireBrowser.mockImplementation(() => {
        throw new ConnectorError('Installeer Chrome');
    });
    await expect(printerWith(false).preflight()).rejects.toThrow(
        'Installeer Chrome',
    );
});
