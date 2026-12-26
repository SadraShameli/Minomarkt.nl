const HOST_COOKIE = {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: true,
} as const;

export const STAFF_SESSION = {
    ...HOST_COOKIE,
    maxAge: 10 * 60 * 60,
    name: '__Host-staff',
} as const;

export const STAFF_STATE = {
    ...HOST_COOKIE,
    maxAge: 10 * 60,
    name: '__Host-staff_state',
} as const;
