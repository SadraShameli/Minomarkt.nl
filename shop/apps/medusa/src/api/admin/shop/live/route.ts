import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { z } from 'zod';

import { describeError } from '../../../../lib/describe-error.ts';
import { LiveChange } from '../../../../lib/live-change.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { ANNOUNCE } from '../../../../workflows/live/announce.ts';

const CHECK_EVERY_MS = 25_000;
const SIGN_OF_LIFE = ': alive\n\n';

const Finished = z.object({
    eventType: z.literal('onFinish'),
    result: LiveChange,
});

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth);
    const engine = scope.resolve(Modules.WORKFLOW_ENGINE);
    const logger = scope.resolve(ContainerRegistrationKeys.LOGGER);
    const page = randomUUID();

    function pass(notice: unknown): void {
        const finished = Finished.safeParse(notice);
        if (finished.success) {
            response.write(
                `data: ${JSON.stringify(finished.data.result)}\n\n`,
            );
        }
    }

    async function check(): Promise<void> {
        try {
            await requireStaff(scope, auth);
            response.write(SIGN_OF_LIFE);
        } catch (error) {
            logger.info(
                `The live connection was closed: ${describeError(error)}`,
            );
            response.end();
        }
    }

    function leave(): void {
        clearInterval(timer);
        Promise.resolve(
            engine.unsubscribe({ subscriberOrId: page, workflowId: ANNOUNCE }),
        ).catch((error: unknown) =>
            logger.error(
                `A closed dashboard still listens: ${describeError(error)}`,
            ),
        );
    }

    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    response.on('close', leave);
    await engine.subscribe({
        subscriber: pass,
        subscriberId: page,
        workflowId: ANNOUNCE,
    });
    if (response.destroyed) {
        leave();
        return;
    }
    response.writeHead(200, {
        'Cache-Control': 'no-store, no-transform',
        'Connection': 'keep-alive',
        'Content-Type': 'text/event-stream',
        'X-Accel-Buffering': 'no',
    });
    response.write(SIGN_OF_LIFE);
}
