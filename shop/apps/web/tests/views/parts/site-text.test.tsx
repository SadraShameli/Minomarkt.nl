import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TextView } from '~/server/content';
import { SiteText } from '~/views/parts/site-text';

const HeaderState = { Both: 3, Column: 1, None: 0, Row: 2 } as const;
type HeaderState = (typeof HeaderState)[keyof typeof HeaderState];

function cell(text: string, headerState: HeaderState) {
    return {
        children: [
            { children: [{ text, type: 'text' }], type: 'paragraph' },
        ],
        colSpan: 1,
        headerState,
        rowSpan: 1,
        type: 'tablecell',
    };
}

function table(...rows: ReturnType<typeof cell>[][]): TextView {
    return {
        root: {
            children: [
                {
                    children: rows.map((children) => ({
                        children,
                        type: 'tablerow',
                    })),
                    type: 'table',
                },
            ],
            type: 'root',
        },
    };
}

describe('a table in a text', () => {
    it('has its first row as head and its first column as row names', () => {
        render(
            <SiteText
                text={table(
                    [
                        cell('Gerecht', HeaderState.Both),
                        cell('Personen', HeaderState.Column),
                    ],
                    [
                        cell('Schaal', HeaderState.Row),
                        cell('4', HeaderState.None),
                    ],
                )}
            />,
        );
        const [head, body] = screen.getAllByRole('rowgroup');
        if (!head || !body) {
            throw new Error('The table has no head or body');
        }
        expect(
            within(head)
                .getAllByRole('columnheader')
                .map(({ textContent }) => textContent),
        ).toEqual(['Gerecht', 'Personen']);
        expect(within(body).getByRole('rowheader').textContent).toBe('Schaal');
        expect(within(body).getByRole('cell').textContent).toBe('4');
    });

    it('is a stop for the keyboard with the name of its heading', () => {
        const plain = table([cell('Pizza', HeaderState.Row)]);
        const heading = {
            children: [{ text: 'Bewaartermijnen', type: 'text' }],
            tag: 'h2',
            type: 'heading',
        };
        render(
            <>
                <SiteText text={plain} />
                <SiteText
                    text={{
                        root: {
                            ...plain.root,
                            children: [heading, ...(plain.root.children ?? [])],
                        },
                    }}
                />
            </>,
        );
        expect(
            screen
                .getAllByRole('region')
                .map((region) => region.getAttribute('aria-label')),
        ).toEqual(['Tabel', 'Tabel: Bewaartermijnen']);
    });

    it('stays whole when only its one column holds names', () => {
        render(
            <SiteText
                text={table(
                    [cell('Pizza', HeaderState.Row)],
                    [cell('Burger', HeaderState.Row)],
                )}
            />,
        );
        expect(screen.getAllByRole('rowgroup')).toHaveLength(1);
        expect(screen.getAllByRole('rowheader')).toHaveLength(2);
    });
});
