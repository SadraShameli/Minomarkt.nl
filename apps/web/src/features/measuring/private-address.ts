export const PRIVATE_PARAMETERS = [
    'key',
    'id',
    'email',
    'token',
    'code',
] as const;

export const PRIVATE_PATHS = [
    '/afrekenen/order-received/',
    '/afrekenen/order-pay/',
    '/afrekenen/testbestelling/',
    '/account/link/',
    '/account/google/',
    '/account/opnieuw/',
    '/nieuwsbrief/bevestigd/',
    '/afmelden/',
    '/voorraadmelding/',
    '/winkelmail/',
    '/mijn-gegevens/',
    '/voorbeeld/',
] as const;

const ANY_SITE = 'https://shop.example.test';

export function hasPrivateParameter(address: string): boolean {
    const { searchParams } = new URL(address, ANY_SITE);
    return PRIVATE_PARAMETERS.some((name) => searchParams.has(name));
}

export function isPrivateAddress(address: string): boolean {
    const path = `${new URL(address, ANY_SITE).pathname}/`;
    return (
        PRIVATE_PATHS.some((start) => path.startsWith(start)) ||
        hasPrivateParameter(address)
    );
}

export function openPrivatePage(address: string): void {
    window.location.assign(address);
}
