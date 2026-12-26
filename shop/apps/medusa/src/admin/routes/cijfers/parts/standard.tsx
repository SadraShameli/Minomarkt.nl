import { Button, DropdownMenu } from '@medusajs/ui';
import {
    type ReportBlock,
    ReportBlockKind,
} from '@minomarkt/shared/shapes/report';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ReportDate } from '../../../../workflows/reports/read/report-date.ts';
import {
    Comparison,
    StandardPeriod,
    StandardReport,
    StockFilter,
} from '../../../../workflows/reports/read/standard/choices.ts';
import { Downloads } from '../../../components/reports/downloads.tsx';
import { Choice } from '../../../components/reports/fields.tsx';
import {
    ownPeriodOf,
    OwnPeriodFields,
} from '../../../components/reports/own-period.tsx';
import { useReport } from '../../../components/reports/read-report.ts';
import { Report } from '../../../components/reports/report.tsx';
import { useQuestion } from '../../../components/reports/use-question.ts';

const NONE = 'none';
const OWN = 'own';

function firstColumns(blocks: readonly ReportBlock[]): readonly string[] {
    const table = blocks.find(({ kind }) => kind === ReportBlockKind.Table);
    return table?.kind === ReportBlockKind.Table ? table.columns : [];
}

interface ColumnsProps {
    readonly columns: readonly string[];
    readonly hidden: ReadonlySet<string>;
    readonly onChange: (hidden: ReadonlySet<string>) => void;
}

function Columns({ columns, hidden, onChange }: ColumnsProps) {
    const { t } = useTranslation('reports');
    return (
        <DropdownMenu>
            <DropdownMenu.Trigger asChild>
                <Button size="small" variant="secondary">
                    {t('fields.columns')}
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content>
                {columns.slice(1).map((column) => (
                    <DropdownMenu.CheckboxItem
                        checked={!hidden.has(column)}
                        key={column}
                        onCheckedChange={(isShown) => {
                            const next = new Set(hidden);
                            if (isShown) {
                                next.delete(column);
                            } else {
                                next.add(column);
                            }
                            onChange(next);
                        }}
                        onSelect={(event) => event.preventDefault()}
                    >
                        {column}
                    </DropdownMenu.CheckboxItem>
                ))}
            </DropdownMenu.Content>
        </DropdownMenu>
    );
}

export function StandardReports() {
    const { t } = useTranslation('reports');
    const question = useQuestion();
    const { change, valueOf } = question;
    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
    const name =
        Object.values(StandardReport).find((one) => one === valueOf('name')) ??
        StandardReport.Sales;
    const isStock = name === StandardReport.Stock;
    const period = valueOf('period', StandardPeriod.ThisMonth);
    const own = ownPeriodOf(question);
    const isComplete = isStock || period !== OWN || own !== null;
    const column = valueOf('column');
    const descending = valueOf('descending');
    const query = {
        column,
        compare: isStock ? '' : valueOf('compare'),
        date: valueOf('date', ReportDate.BookedDay),
        descending,
        stock: isStock ? valueOf('stock', StockFilter.All) : '',
        ...(period === OWN && !isStock
            ? own
            : { period: isStock ? StandardPeriod.Today : period }),
    };
    const asked = {
        address: `/admin/shop/figures/standard/${name}`,
        isEnabled: isComplete,
        query,
    } as const;
    const { data } = useReport(asked);
    const namesOf = (group: string, values: readonly string[]) =>
        Object.fromEntries(
            values.map((value) => [value, t(`standard.${group}.${value}`)]),
        );

    function sortBy(chosen: number): void {
        const isSame = column === String(chosen);
        change({
            column: String(chosen),
            descending: isSame && descending === '1' ? '0' : '1',
        });
    }

    return (
        <>
            <div className="flex flex-wrap items-end gap-3">
                <Choice
                    choices={namesOf('names', Object.values(StandardReport))}
                    label={t('fields.report')}
                    onChange={(next) => {
                        setHidden(new Set());
                        change({ column: null, descending: null, name: next });
                    }}
                    value={name}
                />
                {isStock ? (
                    <Choice
                        choices={namesOf('stock', Object.values(StockFilter))}
                        label={t('fields.stock')}
                        onChange={(stock) => change({ stock })}
                        value={query.stock}
                    />
                ) : (
                    <>
                        <Choice
                            choices={namesOf('periods', [
                                ...Object.values(StandardPeriod),
                                OWN,
                            ])}
                            label={t('fields.period')}
                            onChange={(next) => change({ period: next })}
                            value={period}
                        />
                        {period === OWN && (
                            <OwnPeriodFields question={question} />
                        )}
                        {name !== StandardReport.Vat && (
                            <Choice
                                choices={namesOf(
                                    'dates',
                                    Object.values(ReportDate),
                                )}
                                label={t('fields.date')}
                                onChange={(date) => change({ date })}
                                value={query.date}
                            />
                        )}
                        <Choice
                            choices={namesOf('compare', [
                                NONE,
                                ...Object.values(Comparison),
                            ])}
                            label={t('fields.compare')}
                            onChange={(next) =>
                                change({
                                    compare: next === NONE ? null : next,
                                })
                            }
                            value={query.compare || NONE}
                        />
                    </>
                )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Columns
                    columns={firstColumns(data?.blocks ?? [])}
                    hidden={hidden}
                    onChange={setHidden}
                />
                <Downloads
                    isDisabled={!isComplete}
                    query={{ ...query, name, report: 'standard' }}
                />
            </div>
            <Report
                {...asked}
                mainTable={{
                    hidden,
                    sorting: {
                        column: column === '' ? null : Number(column),
                        isDescending: descending === '1',
                        onSort: sortBy,
                    },
                }}
            />
        </>
    );
}
