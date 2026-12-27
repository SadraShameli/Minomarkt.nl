import {
    type ReportBlock,
    ReportBlockKind,
    ReportValueKind,
} from '@minomarkt/shared/shapes/report';
import { describe, expect, it } from 'vitest';

import { writePlain } from '@minomarkt/emails/chat/markup';
import { reportSections } from '@minomarkt/emails/chat/report';

const count = (value: number) => ({ kind: ReportValueKind.Count, value });
const words = (value: string) => ({ kind: ReportValueKind.Text, value });

function table(title: string, names: readonly string[]): ReportBlock {
    return {
        columns: ['Gerecht', 'Besteld'],
        kind: ReportBlockKind.Table,
        rows: names.map((name, place) => [words(name), count(place + 1)]),
        title,
    };
}

function pageOf(blocks: ReportBlock[], page: number, size = 2) {
    const shown = reportSections(
        {
            blocks,
            contents: 'Zonder geannuleerde bestellingen.',
            dateName: 'Afhaaldag',
            madeAt: '2027-01-09T10:00:00.000Z',
            title: 'Voorbeeld',
        },
        page,
        size,
    );
    return { ...shown, text: writePlain(shown.sections) };
}

const figures: ReportBlock = {
    figures: [
        {
            earlier: [{ label: 'Gisteren', value: null }],
            label: 'Bestellingen',
            value: count(1200),
        },
    ],
    kind: ReportBlockKind.Figures,
    title: 'Vandaag',
};

describe('a report as a message', () => {
    it('shows the figures once, and what is unknown as a line', () => {
        const blocks = [figures, table('Lijst', ['Falafel', 'Pizza', 'Soep'])];
        expect(pageOf(blocks, 1).text).toContain(
            'Bestellingen: 1.200 · Gisteren: –',
        );
        expect(pageOf(blocks, 2).text).not.toContain('Bestellingen');
    });

    it('goes on over tables and keeps their headings', () => {
        const blocks = [
            table('Zaterdag', ['Falafel', 'Pizza', 'Soep']),
            table('Zondag', ['Salade']),
        ];
        const { text, total } = pageOf(blocks, 2);
        expect(total).toBe(2);
        expect(text).toContain('Zaterdag\nSoep · Besteld: 3');
        expect(text).toContain('Zondag\nSalade · Besteld: 1');
        expect(text).not.toContain('Falafel');
    });

    it('names the date and what counts first, so a cut never takes it', () => {
        const blocks = [table('Lijst', ['Falafel', 'Pizza', 'Soep'])];
        for (const page of [1, 2]) {
            expect(
                pageOf(blocks, page).text.startsWith(
                    'Afhaaldag · Zonder geannuleerde bestellingen.',
                ),
            ).toBe(true);
        }
    });

    it('says when a table is empty and keeps to the last page', () => {
        expect(pageOf([table('Lijst', [])], 1).text).toContain(
            'Lijst\nHier is niets te tonen.',
        );
        expect(pageOf([table('Lijst', ['Falafel'])], 9).page).toBe(1);
    });
});
