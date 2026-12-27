export function privateCookie<Name extends string>(name: Name) {
    return {
        httpOnly: true,
        name,
        path: '/',
        sameSite: 'lax',
        secure: true,
    } as const;
}
