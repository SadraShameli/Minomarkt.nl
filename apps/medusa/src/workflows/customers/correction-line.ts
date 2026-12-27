import {
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import type { StaffAct } from '~/modules/staff/access/log-fault';
import { actorOf } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import type { CorrectionWork } from './correction-input.ts';

export interface CorrectionBase extends StaffAct {
    readonly customerId: string;
    readonly key: string;
}

export interface CorrectionDetails {
    readonly addressId?: string;
    readonly fields?: string[];
}

export function logCorrection(
    input: WorkflowData<CorrectionBase>,
    work: CorrectionWork,
    details: CorrectionDetails | WorkflowData<CorrectionDetails> = {},
): void {
    logAction(
        transform({ details, input }, (given) => ({
            action: StaffAction.CustomerCorrect,
            channel: given.input.channel,
            details: { ...given.details, work },
            key: given.input.key,
            person: actorOf(given.input.person),
            result: ActionResult.Done,
            subject: given.input.customerId,
        })),
    );
}
