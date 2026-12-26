import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { type AlertInput, raiseAlert } from '../messages/raise-alert.ts';
import type { Period } from './read/period.ts';
import { readTax, type TaxReport } from './read/tax.ts';

type FiguresDiffer = Pick<AlertInput, 'subject' | 'values'>;

export const raiseFiguresDiffer = createWorkflow(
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
    const differenceCents = tax.differences.reduce(
        (total, { expectedCents, foundCents }) =>
            total + Math.abs(foundCents - expectedCents),
        0,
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
