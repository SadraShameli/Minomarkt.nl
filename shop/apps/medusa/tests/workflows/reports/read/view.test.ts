import { ReportView } from '@minomarkt/shared/shapes/report';
import { describe, expect, it } from 'vitest';

import {
    barsBlock,
    buildReport,
    cents,
    changeInPercent,
    count,
    DateName,
    day,
    figure,
    figuresBlock,
    ORDER_CONTENTS,
    percent,
    periodText,
    type ReportParts,
    tableBlock,
    text,
    textBlock,
} from '../../../../src/workflows/reports/read/view.ts';

const PARTS: ReportParts = {
    blocks: [],
    contents: ORDER_CONTENTS,
    date: DateName.PickupDay,
    madeAt: new Date('2027-01-09T13:30:00.000Z'),
    period: { from: '2027-01-09', to: '2027-01-09' },
    title: 'Verkoopcijfers',
};

describe('a report', () => {
    it('names its date, its period and what is in it', () => {
        expect(buildReport(PARTS)).toEqual({
            title: 'Verkoopcijfers',
            dateName: 'Afhaaldag: 9 jan 2027',
            contents: ORDER_CONTENTS,
            madeAt: '2027-01-09T13:30:00.000Z',
            blocks: [],
        });
    });

    it('names only its date when it has no period', () => {
        expect(buildReport({ ...PARTS, period: null }).dateName).toBe(
            'Afhaaldag',
        );
    });

    it.each([
        { date: '' as DateName },
        { date: 'Dag' as DateName },
        { contents: '' },
        { contents: '  ' },
    ])('cannot be built with %o', (missing) => {
        expect(() => buildReport({ ...PARTS, ...missing })).toThrow(
            'does not name its date',
        );
    });

    it('holds every kind of block and value', () => {
        const report = buildReport({
            ...PARTS,
            blocks: [
                figuresBlock('Verkoop', [
                    figure('Bestellingen', count(2), [
                        { label: 'Gisteren', value: count(1) },
                    ]),
                    figure('Gemiddeld', null),
                ]),
                tableBlock(
                    'Per dag',
                    ['Afhaaldag', 'Verschil', 'Bestelwaarde'],
                    [
                        [day('2027-01-09'), percent(-10), cents(1234)],
                        [text('Totaal'), null, cents(1234)],
                    ],
                ),
                barsBlock('Drukste uren', [
                    { label: '17:00 tot 18:00', value: count(2) },
                ]),
                textBlock('Afhalen', 'Vandaag is afhalen gesloten.'),
            ],
        });
        expect(ReportView.parse(report)).toEqual(report);
    });

    it('refuses a row that does not fit', () => {
        expect(() =>
            tableBlock('Per dag', ['Afhaaldag'], [[count(1), count(2)]]),
        ).toThrow('does not fit');
    });
});

describe('the texts and values', () => {
    it('writes a period of more days with both ends', () => {
        expect(periodText({ from: '2026-12-28', to: '2027-01-03' })).toBe(
            '28 dec 2026 t/m 3 jan 2027',
        );
    });

    it.each([
        [1500, 1000, 50],
        [900, 1000, -10],
        [0, 1000, -100],
    ])('compares %i with %i as %i percent', (now, earlier, value) => {
        expect(changeInPercent(now, earlier)).toEqual(percent(value));
    });

    it('gives no percentage when there was nothing before', () => {
        expect(changeInPercent(1000, 0)).toBeNull();
    });
});
