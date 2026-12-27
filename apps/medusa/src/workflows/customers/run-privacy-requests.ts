import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import { subMinutes } from 'date-fns';

import { describeError } from '~/lib/describe-error';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { runErasing } from './erase-person.ts';
import { exportPerson } from './export-person.ts';

const MINUTES_FOR_THE_EVENT = 5;

interface OpenRequest {
    readonly id: string;
    readonly kind: PrivacyKind;
}

export async function runRequest(
    scope: MedusaContainer,
    { id, kind }: OpenRequest,
): Promise<void> {
    if (kind === PrivacyKind.Copy) {
        await exportPerson(scope).run({ input: { requestId: id } });
        return;
    }
    await runErasing(scope, id);
}

async function runEach(
    scope: MedusaContainer,
    requests: readonly OpenRequest[],
): Promise<number> {
    let failed = 0;
    for (const request of requests) {
        try {
            await runRequest(scope, request);
        } catch (error) {
            failed += 1;
            captureError(
                new Error(
                    `A privacy request did not run: ${describeError(error)}`,
                ),
                { fields: { request: request.id }, tag: 'privacy' },
            );
        }
    }
    return failed;
}

export async function runForgottenRequests(
    scope: MedusaContainer,
): Promise<{ readonly failed: number; readonly requests: number }> {
    const now = new Date();
    const forgotten = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listPrivacyRequests(
            {
                $or: [
                    {
                        state: PrivacyState.Confirmed,
                        updated_at: {
                            $lte: subMinutes(now, MINUTES_FOR_THE_EVENT),
                        },
                    },
                    { state: PrivacyState.Waiting },
                    {
                        next_attempt_at: { $lte: now },
                        state: PrivacyState.Working,
                    },
                ],
            },
            { order: { created_at: 'ASC' }, select: ['id', 'kind'] },
        );
    return {
        failed: await runEach(
            scope,
            forgotten.map(({ id, kind }) => ({ id, kind })),
        ),
        requests: forgotten.length,
    };
}
