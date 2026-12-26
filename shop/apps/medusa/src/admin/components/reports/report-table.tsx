import { Table, Text } from '@medusajs/ui';
import {
    isNumber,
    type ReportCell,
    valueText,
} from '@minomarkt/emails/lib/report-value';
import {
    type ReportBlock,
    type ReportBlockKind,
    ReportValueKind,
} from '@minomarkt/shared/shapes/report';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const PER_PAGE = 50;
const ORDER_COLUMN = 'Bestelling';
const ORDER_NUMBER = /^\d+$/;

export interface Sorting {
    readonly column: number | null;
    readonly isDescending: boolean;
    readonly onSort: (column: number) => void;
}

interface ReportTableProps {
    readonly block: Extract<
        ReportBlock,
        { kind: typeof ReportBlockKind.Table }
    >;
    readonly hidden?: ReadonlySet<string>;
    readonly sorting?: Sorting;
}

function Cell({
    column,
    value,
}: {
    readonly column: string;
    readonly value: ReportCell;
}) {
    const number = value === null ? '' : String(value.value);
    if (column === ORDER_COLUMN && ORDER_NUMBER.test(number)) {
        return (
            <Link
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                to={`/orders?words=${number}`}
            >
                #{number}
            </Link>
        );
    }
    return valueText(value);
}

function staysOnOneLine(value: ReportCell): boolean {
    return isNumber(value) || value?.kind === ReportValueKind.Day;
}

function sortState(
    { column, isDescending }: Sorting,
    place: number,
): 'ascending' | 'descending' | 'none' {
    if (column !== place) {
        return 'none';
    }
    return isDescending ? 'descending' : 'ascending';
}

function Heading({
    column,
    place,
    sorting,
}: {
    readonly column: string;
    readonly place: number;
    readonly sorting: Sorting | undefined;
}) {
    if (sorting === undefined) {
        return <Table.HeaderCell>{column}</Table.HeaderCell>;
    }
    const state = sortState(sorting, place);
    const arrow = { ascending: ' ↑', descending: ' ↓', none: '' }[state];
    return (
        <Table.HeaderCell aria-sort={state}>
            <button onClick={() => sorting.onSort(place)} type="button">
                {column}
                <span aria-hidden="true">{arrow}</span>
            </button>
        </Table.HeaderCell>
    );
}

export function ReportTable({ block, hidden, sorting }: ReportTableProps) {
    const { t } = useTranslation('reports');
    const [asked, setAsked] = useState(0);
    const pages = Math.max(1, Math.ceil(block.rows.length / PER_PAGE));
    const page = Math.min(asked, pages - 1);
    const shown = block.columns.flatMap((column, place) =>
        hidden?.has(column) ? [] : [{ column, place }],
    );
    if (block.rows.length === 0) {
        return (
            <Text className="px-6 py-4 text-ui-fg-subtle" size="small">
                {t('nothing')}
            </Text>
        );
    }
    return (
        <>
            <div className="overflow-x-auto">
                <Table>
                    <Table.Header>
                        <Table.Row>
                            {shown.map(({ column, place }) => (
                                <Heading
                                    column={column}
                                    key={place}
                                    place={place}
                                    sorting={sorting}
                                />
                            ))}
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {block.rows
                            .slice(page * PER_PAGE, (page + 1) * PER_PAGE)
                            .map((row, line) => (
                                <Table.Row key={line}>
                                    {shown.map(({ column, place }) => (
                                        <Table.Cell
                                            className={
                                                staysOnOneLine(
                                                    row[place] ?? null,
                                                )
                                                    ? 'whitespace-nowrap tabular-nums'
                                                    : ''
                                            }
                                            key={place}
                                        >
                                            <Cell
                                                column={column}
                                                value={row[place] ?? null}
                                            />
                                        </Table.Cell>
                                    ))}
                                </Table.Row>
                            ))}
                    </Table.Body>
                </Table>
            </div>
            {pages > 1 && (
                <Table.Pagination
                    canNextPage={page < pages - 1}
                    canPreviousPage={page > 0}
                    count={block.rows.length}
                    nextPage={() => setAsked(page + 1)}
                    pageCount={pages}
                    pageIndex={page}
                    pageSize={PER_PAGE}
                    previousPage={() => setAsked(page - 1)}
                    translations={{
                        next: t('pages.next'),
                        of: t('pages.of'),
                        pages: t('pages.pages'),
                        prev: t('pages.previous'),
                        results: t('pages.results'),
                    }}
                />
            )}
        </>
    );
}
