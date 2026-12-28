import { privateCookie } from '~/lib/private-cookie';

export const STAFF_SESSION = {
    ...privateCookie('__Host-staff'),
    maxAge: 10 * 60 * 60,
} as const;

export const STAFF_STATE = {
    ...privateCookie('__Host-staff_state'),
    maxAge: 10 * 60,
} as const;
