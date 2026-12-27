import { PaperLayout } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { EscPosPrinter } from '../src/esc-pos-printer';
import { JOB } from './samples';

const COLUMNS = 48;
const CUT = Buffer.from([0x1d, 0x56, 0x00]);
const START_LENGTH = 5;

function printerWith(isCut: boolean): EscPosPrinter {
    return new EscPosPrinter(new URL('tcp://printer.example.test'), isCut);
}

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
