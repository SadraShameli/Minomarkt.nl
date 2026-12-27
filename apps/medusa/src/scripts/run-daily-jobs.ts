import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { type JobAnswer, JobOutcome, runJobOnce } from '../lib/jobs/run-job.ts';

const DAILY_JOBS = [
    { name: 'expire-points', stopsTheRest: true },
    { name: 'best-sellers', stopsTheRest: false },
    { name: 'clean-up', stopsTheRest: true },
    { name: 'refresh-search', stopsTheRest: false },
    { name: 'morning-report', stopsTheRest: false },
    { name: 'google-figures', stopsTheRest: false },
] as const;

function textOf(answer: JobAnswer): string {
    switch (answer.outcome) {
        case JobOutcome.Done: {
            return 'ran';
        }
        case JobOutcome.AlreadyRan: {
            return 'ran already today, or is running';
        }
        case JobOutcome.Failed: {
            return `failed: ${answer.error}`;
        }
        case JobOutcome.Unknown: {
            return 'is not there yet';
        }
    }
}

export default async function runDailyJobs({
    container,
}: ExecArgs): Promise<void> {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
    const notRun: string[] = [];
    let isStopped = false;
    for (const { name, stopsTheRest } of DAILY_JOBS) {
        if (isStopped) {
            logger.warn(`${name}: not started`);
            notRun.push(name);
            continue;
        }
        const answer = await runJobOnce(container, name);
        logger.info(`${name}: ${textOf(answer)}`);
        if (
            answer.outcome === JobOutcome.Failed ||
            answer.outcome === JobOutcome.Unknown
        ) {
            notRun.push(name);
        }
        isStopped = stopsTheRest && answer.outcome === JobOutcome.Failed;
    }
    if (notRun.length > 0) {
        throw new Error(`These daily jobs did not run: ${notRun.join(', ')}`);
    }
}
