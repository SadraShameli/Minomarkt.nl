import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { isSameSecret } from '../../../../../../lib/same-secret.ts';
import { throwUnauthorized } from '../../../../../../lib/session.ts';
import { readKey } from '../../../../../../modules/system/settings/read.ts';
import { KeyFault } from '../../../../../../modules/system/settings/row.ts';
import { optOut } from '../../../../../../workflows/newsletter/opt-out.ts';

const MOST_EVENTS = 500;
const TRY_AGAIN_LATER = 503;

const Token = z.object({ token: z.string() });

const Unsubscribed = z.object({
    email: z.string().trim().max(LONGEST_EMAIL).pipe(z.email()),
    event: z.literal('unsubscribe'),
});

function unsubscribedIn(body: unknown): string[] {
    const events: readonly unknown[] = Array.isArray(body) ? body : [body];
    return events.slice(0, MOST_EVENTS).flatMap((event) => {
        const found = Unsubscribed.safeParse(event);
        return found.success ? [found.data.email] : [];
    });
}

export async function POST(
    { body, query, scope }: MedusaRequest<unknown>,
    response: MedusaResponse,
): Promise<void> {
    const secret = await readKey(SettingGroup.Newsletter, 'webhookSecret');
    if (!secret.ok && secret.reason === KeyFault.Unreadable) {
        response.sendStatus(TRY_AGAIN_LATER);
        return;
    }
    const given = Token.safeParse(query).data?.token;
    if (!isSameSecret(given, secret.ok ? secret.value : null)) {
        throwUnauthorized();
    }
    const emails = unsubscribedIn(body);
    try {
        if (emails.length > 0) {
            await optOut(scope).run({ input: { emails } });
        }
    } catch (fault) {
        captureException(
            new Error('An opt-out from Brevo was not stored', {
                cause: fault,
            }),
        );
        response.sendStatus(TRY_AGAIN_LATER);
        return;
    }
    response.sendStatus(200);
}
