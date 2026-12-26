import { sendsPersonalData } from '@minomarkt/observing/sentry';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    captureRequestError,
    setUser,
    type User,
    withIsolationScope,
} from '@sentry/nextjs';

import { sessionInHeader } from '~/server/session';
import { readCustomerOfSession } from '~/server/shop';

type Failure = Parameters<typeof captureRequestError>;

async function readUser([, { headers }]: Failure): Promise<User | null> {
    if (!sendsPersonalData()) {
        return null;
    }
    const token = sessionInHeader([headers.cookie ?? ''].flat().join(';'));
    if (token === null) {
        return null;
    }
    const answer = await readCustomerOfSession(token);
    return isProblem(answer)
        ? null
        : {
              email: answer.customer.email ?? undefined,
              id: answer.customer.id,
          };
}

export async function reportRequestError(...failure: Failure): Promise<void> {
    const user = await readUser(failure);
    withIsolationScope(() => {
        setUser(user);
        captureRequestError(...failure);
    });
}
