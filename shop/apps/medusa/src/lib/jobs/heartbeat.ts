import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';

import { readEnvironment } from '../../environment.ts';
import { describeError } from '../describe-error.ts';

const LONGEST_WAIT_MS = 10_000;

export async function reportGoodTurn(
    scope: MedusaContainer,
    job: string,
): Promise<void> {
    const monitor = readEnvironment().JOB_MONITORS?.[job];
    if (monitor === undefined || !mayLeave(OutsideService.ErrorReports)) {
        return;
    }
    const address = new URL(monitor);
    address.searchParams.set('status', 'up');
    try {
        const answer = await fetch(address, {
            signal: AbortSignal.timeout(LONGEST_WAIT_MS),
        });
        if (!answer.ok) {
            throw Object.assign(new Error(), { status: answer.status });
        }
    } catch (error) {
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(
                `The monitor of the job ${job} was not reached: ` +
                    describeError(error),
            );
    }
}
