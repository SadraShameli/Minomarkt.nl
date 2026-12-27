import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { sumOf } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { type AlertInput, raiseAlert } from '../messages/raise-alert.ts';
import { readDeposits } from './read/deposits.ts';
import { readEveningReport } from './read/evening.ts';
import { readMorningReport } from './read/morning.ts';
import { OrderExportQuestion } from './read/order-export.ts';
import { readOwnerFigures } from './read/owner-figures.ts';
import {
    ClosedKind,
    closedPeriod,
    lastDays,
    OwnPeriod,
    type Period,
    periodAllowed,
    periodOf,
    PeriodQuestion,
} from './read/period.ts';
import { PointsQuestion, readPointsFigures } from './read/points.ts';
import { readPreorders } from './read/preorders.ts';
import { readReviewFigures } from './read/reviews.ts';
import { readSearchWords, SearchWordsQuestion } from './read/search-words.ts';
import { readStaffFigures } from './read/staff-figures.ts';
import {
    standardPeriodOf,
    StandardQuestion,
    StandardReport,
} from './read/standard/question.ts';
import { readStandardReport } from './read/standard/read.ts';
import { readTaxLinesReport } from './read/tax-lines.ts';
import { readTax, type TaxReport } from './read/tax.ts';

const REVIEW_DAYS = 30;

const TAX_WARNING =
    'Let op: de btw klopt niet met de bestellingen, betalingen en terugbetalingen. Gebruik deze cijfers nog niet voor de aangifte.';

export const ReportName = {
    Figures: 'figures',
    Morning: 'morning',
    Evening: 'evening',
    Owner: 'owner',
    Points: 'points',
    Deposits: 'deposits',
    Preorders: 'preorders',
    Reviews: 'reviews',
    SearchWords: 'search-words',
    Standard: 'standard',
    Orders: 'orders',
    Tax: 'tax',
    TaxLines: 'tax-lines',
} as const;

export type ReportName = (typeof ReportName)[keyof typeof ReportName];

const DepositsQuestion = z.object({
    category: z.string().trim().min(1).max(200).nullable().default(null),
    period: OwnPeriod.nullable().default(null),
});

const ReviewsQuestion = z.object({
    period: OwnPeriod.nullable().default(null),
});

export const AskedReport = z.discriminatedUnion('report', [
    z.object({
        report: z.literal(ReportName.Figures),
        question: PeriodQuestion,
    }),
    z.object({ report: z.literal(ReportName.Morning) }),
    z.object({ report: z.literal(ReportName.Evening) }),
    z.object({
        report: z.literal(ReportName.Owner),
        question: z.object({ kind: z.enum(ClosedKind) }),
    }),
    z.object({
        report: z.literal(ReportName.Points),
        question: PointsQuestion,
    }),
    z.object({
        report: z.literal(ReportName.Deposits),
        question: DepositsQuestion,
    }),
    z.object({ report: z.literal(ReportName.Preorders) }),
    z.object({
        report: z.literal(ReportName.Reviews),
        question: ReviewsQuestion,
    }),
    z.object({
        report: z.literal(ReportName.SearchWords),
        question: SearchWordsQuestion,
    }),
    z.object({
        report: z.literal(ReportName.Standard),
        name: z.enum(StandardReport),
        question: StandardQuestion,
    }),
    z.object({
        report: z.literal(ReportName.Orders),
        question: OrderExportQuestion,
    }),
    z.object({
        report: z.literal(ReportName.Tax),
        question: z.object({ period: OwnPeriod }),
    }),
    z.object({
        report: z.literal(ReportName.TaxLines),
        question: z.object({ period: OwnPeriod }),
    }),
]);
export type AskedReport = z.infer<typeof AskedReport>;

export type AskedView = Exclude<
    AskedReport,
    { report: typeof ReportName.Orders }
>;

export interface ReadReport {
    readonly view: ReportView;
    readonly warning: string | null;
}

export const TAX_KINDS: readonly string[] = [
    ReportName.Tax,
    ReportName.TaxLines,
];

const STAFF_KINDS: ReadonlySet<string> = new Set([
    ReportName.Figures,
    ReportName.Morning,
    ReportName.Evening,
    ReportName.Deposits,
    ReportName.Preorders,
    ReportName.Reviews,
]);

export function kindOf(asked: AskedReport): string {
    if (asked.report === ReportName.Figures) {
        return periodAllowed(Role.Staff, asked.question)
            ? asked.report
            : `${asked.report}-period`;
    }
    return asked.report === ReportName.Standard
        ? `${asked.report}-${asked.name}`
        : asked.report;
}

export function actionFor(kind: string): StaffAction {
    if (TAX_KINDS.includes(kind)) {
        return StaffAction.TaxDownload;
    }
    return STAFF_KINDS.has(kind)
        ? StaffAction.FiguresDownload
        : StaffAction.FiguresPeriod;
}

export function periodAsked(asked: AskedReport, now: Date): Period | null {
    switch (asked.report) {
        case ReportName.Figures: {
            return periodOf(asked.question, now);
        }
        case ReportName.Owner: {
            return closedPeriod(asked.question.kind, dayOf(now));
        }
        case ReportName.Points:
        case ReportName.SearchWords: {
            return lastDays(asked.question.days, dayOf(now));
        }
        case ReportName.Reviews: {
            return asked.question.period ?? lastDays(REVIEW_DAYS, dayOf(now));
        }
        case ReportName.Standard: {
            return standardPeriodOf(asked.question.period, now);
        }
        case ReportName.Orders:
        case ReportName.Tax:
        case ReportName.TaxLines: {
            return asked.question.period;
        }
        case ReportName.Deposits:
        case ReportName.Evening:
        case ReportName.Morning:
        case ReportName.Preorders: {
            return lastDays(1, dayOf(now));
        }
    }
}

async function readView(
    scope: MedusaContainer,
    asked: Exclude<AskedView, { report: typeof ReportName.Tax }>,
    now: Date,
): Promise<ReportView> {
    switch (asked.report) {
        case ReportName.Figures: {
            return readStaffFigures(scope, asked.question, now);
        }
        case ReportName.Morning: {
            return readMorningReport(scope, now);
        }
        case ReportName.Evening: {
            return readEveningReport(scope, now);
        }
        case ReportName.Owner: {
            return readOwnerFigures(scope, asked.question.kind, now);
        }
        case ReportName.Points: {
            return readPointsFigures(scope, asked.question, now);
        }
        case ReportName.Deposits: {
            return readDeposits(scope, asked.question, now);
        }
        case ReportName.Preorders: {
            return readPreorders(scope, now);
        }
        case ReportName.Reviews: {
            return readReviewFigures(
                scope,
                asked.question.period ?? lastDays(REVIEW_DAYS, dayOf(now)),
                now,
            );
        }
        case ReportName.SearchWords: {
            return readSearchWords(scope, asked.question, now);
        }
        case ReportName.Standard: {
            return readStandardReport(scope, asked.name, asked.question, now);
        }
        case ReportName.TaxLines: {
            return readTaxLinesReport(scope, asked.question.period, now);
        }
    }
}

type FiguresDiffer = Pick<AlertInput, 'subject' | 'values'>;

const raiseFiguresDiffer = createWorkflow(
    'make-tax-report',
    ({ subject, values }: WorkflowData<FiguresDiffer>) =>
        new WorkflowResponse(
            raiseAlert(AlertKind.FiguresDiffer, subject, values),
        ),
);

export async function readCheckedTax(
    scope: MedusaContainer,
    period: Period,
    now: Date = new Date(),
): Promise<TaxReport> {
    const tax = await readTax(scope, period, now);
    const differenceCents = sumOf(
        tax.differences,
        ({ expectedCents, foundCents }) => Math.abs(foundCents - expectedCents),
    );
    if (differenceCents > 0) {
        await raiseFiguresDiffer(scope).run({
            input: {
                subject: {
                    event: String(differenceCents),
                    id: `${period.from}:${period.to}`,
                    type: 'tax',
                },
                values: {
                    differenceCents,
                    from: period.from,
                    until: period.to,
                },
            },
        });
    }
    return tax;
}

export async function readAskedReport(
    scope: MedusaContainer,
    asked: AskedView,
    now: Date,
): Promise<ReadReport> {
    if (
        asked.report !== ReportName.Tax &&
        asked.report !== ReportName.TaxLines
    ) {
        return { view: await readView(scope, asked, now), warning: null };
    }
    const tax = await readCheckedTax(scope, asked.question.period, now);
    return {
        view:
            asked.report === ReportName.Tax
                ? tax.view
                : await readView(scope, asked, now),
        warning: tax.differences.length === 0 ? null : TAX_WARNING,
    };
}
