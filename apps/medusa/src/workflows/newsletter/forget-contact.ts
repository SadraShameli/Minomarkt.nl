import type { MedusaContainer } from '@medusajs/framework/types';

import { BrevoResult } from '~/lib/brevo/answers';
import { mayAskBrevo, openBrevo } from '~/lib/brevo/client';
import { personKeys } from '~/lib/person-key';

import { forgetSignups } from './end-signups.ts';

export interface ForgottenContact {
    readonly isForgotten: boolean;
    readonly status: number | null;
}

export async function forgetContact(
    scope: MedusaContainer,
    email: string,
): Promise<ForgottenContact> {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        return { isForgotten: true, status: null };
    }
    await forgetSignups(scope, { email_key: emailKey });
    if (!mayAskBrevo()) {
        return { isForgotten: true, status: null };
    }
    const brevo = await openBrevo();
    if (brevo === null) {
        return { isForgotten: false, status: null };
    }
    const { result, status } = await brevo.forget(email.trim().toLowerCase());
    return { isForgotten: result === BrevoResult.Accepted, status };
}
