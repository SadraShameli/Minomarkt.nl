import { reportPage } from '@minomarkt/print/report/page';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { describe, expect, it } from 'vitest';

import {
    barsBlock,
    cents,
    count,
    day,
    figure,
    figuresBlock,
    percent,
    tableBlock,
    text,
    textBlock,
} from '~/workflows/reports/read/view';
import {
    cellText,
    reportTable,
    rowsOf,
    toTable,
} from '~/workflows/reports/table-file';

const FRAME = { brand: 'Voorbeeldwinkel', madeBy: 'Sam', warning: null };
const BYTE_ORDER_MARK = '\uFEFF';

const VIEW: ReportView = {
    title: 'Verkoopcijfers',
    dateName: 'Afhaaldag: 9 jan 2027',
    contents: 'Met btw.',
    madeAt: '2027-01-09T13:30:00.000Z',
    blocks: [
        figuresBlock('Verkoop', [
            figure('Bestellingen', count(2), [
                { label: 'Gisteren', value: count(1) },
            ]),
            figure('Terugbetaald', cents(-123_450)),
        ]),
        tableBlock(
            'Per dag',
            ['Dag', 'Naam', 'Tarief', 'Bedrag'],
            [[day('2027-01-09'), text('=1+1'), percent(9.5), cents(5)]],
        ),
        barsBlock('Verloop', [{ label: '17:00', value: count(3) }]),
        textBlock('Controle', 'Klopt.'),
        tableBlock('Leeg', ['Niets'], [[null]]),
    ],
};

describe('a cell of the table file', () => {
    it.each([
        [cents(123_456), '1234,56'],
        [cents(-1000), '-10,00'],
        [cents(5), '0,05'],
        [count(1234), '1234'],
        [percent(9.5), '9,5'],
        [day('2027-01-09'), '2027-01-09'],
        [null, ''],
    ])('writes %o as %s', (cell, written) => {
        expect(cellText(cell)).toBe(written);
    });

    it.each(['=SUM(A1)', '+31', '-1', '@cmd', ' =1', '\t=1'])(
        'puts a sign before the text %j',
        (words) => {
            expect(cellText(text(words))).toBe(`'${words}`);
        },
    );

    it('leaves a normal text alone', () => {
        expect(cellText(text('Kip - pittig'))).toBe('Kip - pittig');
    });
});

describe('the table file', () => {
    it('keeps the sign of an amount and quotes what needs it', () => {
        const table = toTable([
            ['Naam', 'Bedrag'],
            ['Pizza; groot', '-10,00'],
        ]);
        expect(table).toBe(
            `${BYTE_ORDER_MARK}Naam;Bedrag\n"Pizza; groot";-10,00`,
        );
    });

    it.each([
        [[['a', 'b'], [], ['c']], 'a;b\n;\nc;'],
        [
            [['een "goede" dag', 'twee\nregels']],
            '"een ""goede"" dag";"twee\nregels"',
        ],
        [[["'=1+1", 'a,b']], "'=1+1;a,b"],
        [[], ''],
    ])('writes %j as it always was', (rows, written) => {
        expect(toTable(rows)).toBe(`${BYTE_ORDER_MARK}${written}`);
    });

    it('holds every block of the report', () => {
        const lines = reportTable(VIEW, FRAME)
            .replace(BYTE_ORDER_MARK, '')
            .split('\n')
            .map((line) => line.replace(/;+$/, ''));
        expect(lines[0]).toBe('Verkoopcijfers');
        expect(lines).toContain('Bestellingen;2;Gisteren;1');
        expect(lines).toContain('Terugbetaald;-1234,50');
        expect(lines).toContain("2027-01-09;'=1+1;9,5;0,05");
        expect(lines).toContain('17:00;3');
        expect(lines).toContain('Klopt.');
    });

    it('has a warning on its first line', () => {
        const table = reportTable(VIEW, { ...FRAME, warning: 'Let op' });
        expect(table.replace(BYTE_ORDER_MARK, '')).toMatch(/^Let op;/);
    });

    it('counts its rows', () => {
        expect(rowsOf(VIEW)).toBe(3 + 3 + 2 + 2 + 3);
    });
});

describe('the page of a report file', () => {
    it('shows the same amounts, the date and who made it', () => {
        const page = reportPage(VIEW, FRAME);
        expect(page).toContain('Afhaaldag: 9 jan 2027');
        expect(page).toContain('door Sam');
        expect(page).toMatch(/-€1\.234,50/);
        expect(page).toContain('9,5%');
        expect(page).not.toContain('<script');
    });

    it('shows a warning above the figures', () => {
        const page = reportPage(VIEW, { ...FRAME, warning: 'Let op' });
        expect(page.indexOf('Let op')).toBeLessThan(page.indexOf('<h2'));
    });

    it('writes a name as text', () => {
        const page = reportPage(
            { ...VIEW, blocks: [textBlock('Klant', '<b>Anna</b>')] },
            FRAME,
        );
        expect(page).toContain('&lt;b&gt;Anna');
    });
});
