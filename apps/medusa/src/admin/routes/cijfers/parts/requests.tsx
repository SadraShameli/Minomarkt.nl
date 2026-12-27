import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Choice } from '~/admin/components/filters';
import { Downloads } from '~/admin/components/reports/downloads';
import {
    OwnPeriodFields,
    ownPeriodOf,
} from '~/admin/components/reports/own-period';
import {
    type ReportQuery,
    useReport,
} from '~/admin/components/reports/read-report';
import { Report } from '~/admin/components/reports/report';
import { useQuestion } from '~/admin/components/reports/use-question';
import { LIVE_MS } from '~/admin/lib/fresh';
import { ClosedKind, PeriodChoice } from '~/workflows/reports/read/period';

const FIGURES = 'figures';

const REPORTS = [FIGURES, 'morning', 'evening'] as const;

const PERIODS = [
    PeriodChoice.Days7,
    PeriodChoice.Days30,
    PeriodChoice.Total,
    PeriodChoice.Own,
] as const;

const CATEGORY_COLUMN = 'Categorie';
const DEPOSITS = '/admin/shop/figures/requests/deposits';

interface RequestedProps {
    readonly children?: ReactNode;
    readonly name:
        'deposits' | 'points' | 'preorders' | 'reviews' | 'search-words';
    readonly query: ReportQuery;
}

export function Requested({ children, name, query }: RequestedProps) {
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">{children}</div>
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
                choices={choices.map((one) => [
                    String(one),
                    t('lastDays', { days: one }),
                ])}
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
                all={t('fields.allCategories')}
                choices={names.map((name) => [name, name])}
                label={t('fields.category')}
                onChange={(next) => question.change({ category: next })}
                value={category}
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

export function OwnerFigures() {
    const { t } = useTranslation('reports');
    const { change, valueOf } = useQuestion();
    const kinds = Object.values(ClosedKind);
    const kind = kinds.find((one) => one === valueOf('kind')) ?? ClosedKind.Day;
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <Choice
                    choices={kinds.map((one) => [one, t(`closed.${one}`)])}
                    label={t('fields.period')}
                    onChange={(next) => change({ kind: next })}
                    value={kind}
                />
                <Downloads query={{ kind, report: 'owner' }} />
            </div>
            <Report address="/admin/shop/figures/owner" query={{ kind }} />
        </>
    );
}

export function Today() {
    const { t } = useTranslation('reports');
    const { change, valueOf } = useQuestion();
    const report = REPORTS.find((one) => one === valueOf('report')) ?? FIGURES;
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <Choice
                    choices={REPORTS.map((one) => [one, t(`today.${one}`)])}
                    label={t('fields.report')}
                    onChange={(next) => change({ report: next })}
                    value={report}
                />
                <Downloads query={{ report }} />
            </div>
            <Report
                address="/admin/shop/figures"
                everyMs={LIVE_MS}
                query={{ report }}
            />
        </>
    );
}

export function ChosenPeriod() {
    const { t } = useTranslation('reports');
    const question = useQuestion();
    const choice =
        PERIODS.find((one) => one === question.valueOf('choice')) ??
        PeriodChoice.Days7;
    const own = ownPeriodOf(question);
    const isComplete = choice !== PeriodChoice.Own || own !== null;
    const query = choice === PeriodChoice.Own ? { choice, ...own } : { choice };
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                    <Choice
                        choices={PERIODS.map((one) => [
                            one,
                            t(`periods.${one}`),
                        ])}
                        label={t('fields.period')}
                        onChange={(next) => question.change({ choice: next })}
                        value={choice}
                    />
                    {choice === PeriodChoice.Own && (
                        <OwnPeriodFields question={question} />
                    )}
                </div>
                <Downloads isDisabled={!isComplete} query={query} />
            </div>
            <Report
                address="/admin/shop/figures"
                isEnabled={isComplete}
                query={query}
            />
        </>
    );
}

export function SearchWords() {
    return (
        <RequestedDays choices={[7, 30, 90]} name="search-words" start={30} />
    );
}
