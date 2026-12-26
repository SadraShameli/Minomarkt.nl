import type { MedusaContainer } from '@medusajs/framework/types';

import { BrevoResult } from '../../lib/brevo/answers.ts';
import { openBrevo } from '../../lib/brevo/client.ts';
import { personKeys } from '../../lib/person-key.ts';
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
    const brevo = await openBrevo();
    if (brevo === null) {
        return { isForgotten: false, status: null };
    }
    const { result, status } = await brevo.forget(email.trim().toLowerCase());
    return { isForgotten: result === BrevoResult.Accepted, status };
}
