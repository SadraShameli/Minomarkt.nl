import { folders, routes } from '~/lib/routes';

export function isCheckout(path: string): boolean {
    return (
        path === folders.checkout ||
        path === routes.checkout.index ||
        path.startsWith(`${folders.orderPay}/`)
    );
}
