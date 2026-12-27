import { Button, Table, Text } from '@medusajs/ui';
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

import { Pages } from '~/admin/components/pages';

const PER_PAGE = 50;
const ORDER_COLUMN = 'Bestelling';
const NUMBER_COLUMN = 'Nummer';
const TOTAL = 'Totaal';
const LONG_TEXT = 30;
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
    isTotal,
    value,
}: {
    readonly column: string;
    readonly isTotal: boolean;
    readonly value: ReportCell;
}) {
    const number = value === null ? '' : String(value.value);
    const isOrder =
        column === ORDER_COLUMN ||
        (column === NUMBER_COLUMN && isNumber(value));
    if (isOrder && !isTotal && ORDER_NUMBER.test(number)) {
        return (
            <Link
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                to={`/orders?words=${number}`}
            >
                #{number}
            </Link>
        );
    }
    return <bdi>{valueText(value)}</bdi>;
}

function looksOf(value: ReportCell): string {
    if (isNumber(value) || value?.kind === ReportValueKind.Day) {
        return 'whitespace-nowrap tabular-nums';
    }
    return valueText(value).length > LONG_TEXT ? 'min-w-64' : '';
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
    const arrow = { ascending: '↑', descending: '↓', none: '' }[state];
    return (
        <Table.HeaderCell aria-sort={state}>
            <Button
                className="text-ui-fg-subtle -mx-2 text-left"
                onClick={() => sorting.onSort(place)}
                size="small"
                type="button"
                variant="transparent"
            >
                {column}
                {arrow !== '' && <span aria-hidden="true">{arrow}</span>}
            </Button>
        </Table.HeaderCell>
    );
}

export function ReportTable({ block, hidden, sorting }: ReportTableProps) {
    const { t } = useTranslation('reports');
    const [asked, setAsked] = useState(1);
    const pages = Math.max(1, Math.ceil(block.rows.length / PER_PAGE));
    const page = Math.min(asked, pages);
    const shown = block.columns.flatMap((column, place) =>
        hidden?.has(column) ? [] : [{ column, place }],
    );
    if (block.rows.length === 0) {
        return (
            <Text className="text-ui-fg-subtle px-6 py-4" size="small">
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
                            .slice((page - 1) * PER_PAGE, page * PER_PAGE)
                            .map((row, line) => (
                                <Table.Row key={line}>
                                    {shown.map(({ column, place }) => (
                                        <Table.Cell
                                            className={looksOf(
                                                row[place] ?? null,
                                            )}
                                            key={place}
                                        >
                                            <Cell
                                                column={column}
                                                isTotal={
                                                    row[0]?.value === TOTAL
                                                }
                                                value={row[place] ?? null}
                                            />
                                        </Table.Cell>
                                    ))}
                                </Table.Row>
                            ))}
                    </Table.Body>
                </Table>
            </div>
            <Pages
                onPage={setAsked}
                page={page}
                perPage={PER_PAGE}
                total={block.rows.length}
            />
        </>
    );
}
