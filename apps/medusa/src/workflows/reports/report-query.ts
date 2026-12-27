import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ReportFileType,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

import { readBody } from '../settings/input.ts';
import { actionFor, AskedReport, kindOf, ReportName } from './asked-report.ts';
import { PeriodChoice } from './read/period.ts';

const words = z.string().trim().min(1).max(200).optional();

const FlatQuestion = z.object({
    category: words,
    choice: words,
    column: z.coerce.number().int().nonnegative().optional(),
    compare: words,
    date: words,
    days: words,
    descending: z.enum(['0', '1']).optional(),
    from: words,
    kind: words,
    name: words,
    period: words,
    report: words,
    states: words,
    stock: words,
    to: words,
});

export const FileQuestion = z.object({ type: z.enum(ReportFileType) });

export const StoredFileQuestion = z.object({
    download: z
        .literal('1')
        .optional()
        .transform((asked) => asked === '1'),
    id: z.string().trim().min(1).max(200),
});

const REQUESTED: ReadonlySet<string> = new Set([
    ReportName.Deposits,
    ReportName.Points,
    ReportName.Preorders,
    ReportName.Reviews,
    ReportName.SearchWords,
]);

export function readAsked(
    query: unknown,
    known: { readonly name?: unknown; readonly report?: ReportName } = {},
): AskedReport {
    const flat = readBody(FlatQuestion, {
        ...(typeof query === 'object' ? query : {}),
        ...known,
    });
    const ownPeriod =
        flat.from === undefined && flat.to === undefined
            ? undefined
            : { from: flat.from, to: flat.to };
    return readBody(AskedReport, {
        name: flat.name,
        question: {
            category: flat.category,
            choice: flat.choice ?? PeriodChoice.Today,
            compare: flat.compare,
            date: flat.date,
            days: flat.days,
            from: flat.from,
            kind: flat.kind,
            period: ownPeriod ?? flat.period,
            sort:
                flat.column === undefined
                    ? undefined
                    : {
                          column: flat.column,
                          descending: flat.descending === '1',
                      },
            states: flat.states?.split(','),
            stock: flat.stock,
            to: flat.to,
        },
        report: flat.report ?? ReportName.Figures,
    });
}

export function readRequested(name: string | undefined): ReportName {
    const report = Object.values(ReportName).find((one) => one === name);
    return report !== undefined && REQUESTED.has(report)
        ? report
        : throwProblem(ProblemCode.NotFound, {});
}

export function actionToSee(asked: AskedReport): StaffAction | undefined {
    const action = actionFor(kindOf(asked));
    return action === StaffAction.FiguresDownload ? undefined : action;
}
