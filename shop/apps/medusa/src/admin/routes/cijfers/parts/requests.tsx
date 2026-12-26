import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Downloads } from '../../../components/reports/downloads.tsx';
import { Choice } from '../../../components/reports/fields.tsx';
import {
    ownPeriodOf,
    OwnPeriodFields,
} from '../../../components/reports/own-period.tsx';
import {
    type ReportQuery,
    useReport,
} from '../../../components/reports/read-report.ts';
import { Report } from '../../../components/reports/report.tsx';
import { useQuestion } from '../../../components/reports/use-question.ts';

const ALL = 'all';
const CATEGORY_COLUMN = 'Categorie';
const DEPOSITS = '/admin/shop/figures/requests/deposits';

interface RequestedProps {
    readonly children?: ReactNode;
    readonly name:
        | 'deposits'
        | 'points'
        | 'preorders'
        | 'reviews'
        | 'search-words';
    readonly query: ReportQuery;
}

export function Requested({ children, name, query }: RequestedProps) {
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                    {children}
                </div>
                <Downloads query={{ ...query, report: name }} />
            </div>
            <Report
                address={`/admin/shop/figures/requests/${name}`}
                query={query}
            />
        </>
    );
}

interface RequestedDaysProps {
    readonly choices: readonly number[];
    readonly name: 'points' | 'search-words';
    readonly start: number;
}

export function RequestedDays({ choices, name, start }: RequestedDaysProps) {
    const { t } = useTranslation('reports');
    const { change, valueOf } = useQuestion();
    const days = valueOf('days', String(start));
    return (
        <Requested name={name} query={{ days }}>
            <Choice
                choices={Object.fromEntries(
                    choices.map((one) => [
                        String(one),
                        t('lastDays', { days: one }),
                    ]),
                )}
                label={t('fields.days')}
                onChange={(next) => change({ days: next })}
                value={days}
            />
        </Requested>
    );
}

function useCategoryNames(): string[] {
    const { data } = useReport({ address: DEPOSITS, query: {} });
    const table = data?.blocks.find(
        (block) =>
            block.kind === ReportBlockKind.Table &&
            block.columns[0] === CATEGORY_COLUMN,
    );
    return table?.kind === ReportBlockKind.Table
        ? table.rows.flatMap(([name]) =>
              name === null || name === undefined ? [] : String(name.value),
          )
        : [];
}

export function Deposits() {
    const { t } = useTranslation('reports');
    const question = useQuestion();
    const names = useCategoryNames();
    const category = question.valueOf('category');
    return (
        <Requested
            name="deposits"
            query={{ category, ...ownPeriodOf(question) }}
        >
            <Choice
                choices={{
                    [ALL]: t('fields.allCategories'),
                    ...Object.fromEntries(names.map((name) => [name, name])),
                }}
                label={t('fields.category')}
                onChange={(next) =>
                    question.change({ category: next === ALL ? null : next })
                }
                value={category || ALL}
            />
            <OwnPeriodFields question={question} />
        </Requested>
    );
}

export function Reviews() {
    const question = useQuestion();
    return (
        <Requested name="reviews" query={{ ...ownPeriodOf(question) }}>
            <OwnPeriodFields question={question} />
        </Requested>
    );
}
