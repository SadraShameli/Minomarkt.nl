import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import type { ReleaseResult } from '~/modules/lettermint/service';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { actorOf } from '~/modules/staff/access/log';

import { releaseAddress } from '../messages/release-address.ts';
import { readPerson } from './read/person.ts';
import { type Confirmed, isConfirmed } from './staff-act.ts';

const Prepared = z.object({ customerId: Id });

export interface ReleasedAddress {
    readonly result: ReleaseResult;
}

async function requireBlockedEmail(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const { blockedAddress, contact } = await readPerson(scope, customerId);
    return blockedAddress !== null && contact.email !== null
        ? contact.email
        : throwProblem(ProblemCode.AlreadyDone, {
              at: null,
              person: null,
              state: null,
          });
}

export async function startReleasingAddress(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    body: Confirmed | object,
): Promise<ReleasedAddress> {
    const { channel, person } = act;
    const action = StaffAction.CustomerCorrect;
    const about = { action, subject: customerId };
    if (!isConfirmed(body)) {
        return logFault(scope, act, about, async () =>
            askConfirmation(
                scope,
                person,
                action,
                { customerId },
                [
                    `We mogen weer mailen naar ${await requireBlockedEmail(scope, customerId)}.`,
                    'Doe dit alleen als de klant zegt dat het adres weer werkt.',
                ],
                { subject: customerId },
            ),
        );
    }
    const prepared = Prepared.parse(
        await useConfirmation(scope, person, body.confirmation, {
            action,
            channel,
        }),
    );
    return logFault(scope, act, about, async () => {
        if (prepared.customerId !== customerId) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const { result } = await releaseAddress(scope).run({
            input: {
                actor: actorOf(person),
                channel,
                customerId,
                email: await requireBlockedEmail(scope, customerId),
                key: `release-address:${randomUUID()}`,
            },
        });
        return { result };
    });
}
