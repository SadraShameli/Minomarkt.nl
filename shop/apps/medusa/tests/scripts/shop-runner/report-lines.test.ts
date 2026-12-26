import { expect, it } from 'vitest';

import { reportLines } from '../../../src/scripts/shop-runner/report-lines.ts';

it('writes every kind of block as text', () => {
    const points = { kind: 'count', value: 1200 } as const;
    expect(
        reportLines({
            blocks: [
                {
                    figures: [
                        {
                            earlier: [{ label: 'Vorige week', value: null }],
                            label: 'Punten',
                            value: points,
                        },
                    ],
                    kind: 'figures',
                    title: 'Stand',
                },
                {
                    columns: ['Klant', 'Punten'],
                    kind: 'table',
                    rows: [[{ kind: 'text', value: 'Noor' }, points]],
                    title: 'Klanten',
                },
                { columns: ['Klant'], kind: 'table', rows: [], title: 'Leeg' },
                {
                    bars: [{ label: 'Mei', value: points }],
                    kind: 'bars',
                    title: 'Maanden',
                },
                { kind: 'text', text: 'Er is niets.', title: 'Uitleg' },
            ],
            contents: 'Alleen vaste punten.',
            dateName: 'Stand van nu',
            madeAt: '2027-01-09T14:05:00.000Z',
            title: 'Mino Punten',
        }),
    ).toEqual([
        'Mino Punten',
        'Stand van nu',
        'Alleen vaste punten.',
        '',
        'Stand',
        'Punten: 1.200, Vorige week: –',
        '',
        'Klanten',
        'Klant  Punten\nNoor   1.200',
        '',
        'Leeg',
        'Niets gevonden.',
        '',
        'Maanden',
        'Mei: 1.200',
        '',
        'Uitleg',
        'Er is niets.',
    ]);
});
