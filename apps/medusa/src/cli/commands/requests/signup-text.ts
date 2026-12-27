import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';

import { SIGNUP_LABELS } from '~/workflows/requests/request-views';

export function signupText({ signup }: RequestForStaff): string | null {
    return signup === null ? null : SIGNUP_LABELS[signup];
}
