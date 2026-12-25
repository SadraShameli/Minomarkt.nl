import { forgetTab, readTab, writeTab } from '~/scripts/utils';

const STORAGE_KEY = 'mino-checkout-refused';
const RELOADED = 'reload';

function isReloaded(): boolean {
    const [visit] = window.performance.getEntriesByType('navigation');

    return (
        visit instanceof PerformanceNavigationTiming && visit.type === RELOADED
    );
}

export function rememberRefusedOrder(form: HTMLFormElement): void {
    writeTab(STORAGE_KEY, form.dataset.minoCartFingerprint ?? '');
}

export function forgetRefusedOrder(): void {
    forgetTab(STORAGE_KEY);
}

export function takeRefusedOrder(form: HTMLFormElement): boolean {
    const refused = readTab(STORAGE_KEY);
    forgetRefusedOrder();

    return (
        Boolean(refused) &&
        refused === form.dataset.minoCartFingerprint &&
        isReloaded()
    );
}
