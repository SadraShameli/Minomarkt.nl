import { forgetTab, readTab, writeTab } from '~/scripts/utils';

const STORAGE_KEY = 'mino-checkout-refused';
const RELOADED = 'reload';

function isReloaded(): boolean {
    const [visit] = window.performance.getEntriesByType('navigation');

    return (
        visit instanceof PerformanceNavigationTiming && visit.type === RELOADED
    );
}

export function rememberRefusedOrder(cart: string): void {
    writeTab(STORAGE_KEY, cart);
}

export function forgetRefusedOrder(): void {
    forgetTab(STORAGE_KEY);
}

export function takeRefusedOrder(cart: string): boolean {
    const refused = readTab(STORAGE_KEY);
    forgetRefusedOrder();

    return cart !== '' && refused === cart && isReloaded();
}
