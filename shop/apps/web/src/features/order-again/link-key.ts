import type { ActionKey } from '@minomarkt/shared/shapes/basics';

function storageName(orderNumber: string): string {
    return `mino-order-again-${orderNumber}`;
}

export function keyOfLink(orderNumber: string): ActionKey {
    const made = crypto.randomUUID();
    try {
        const name = storageName(orderNumber);
        const kept = window.sessionStorage.getItem(name);
        if (kept !== null) {
            return kept;
        }
        window.sessionStorage.setItem(name, made);
    } catch (error) {
        reportError(error);
    }
    return made;
}

export function forgetKeyOfLink(orderNumber: string): void {
    try {
        window.sessionStorage.removeItem(storageName(orderNumber));
    } catch (error) {
        reportError(error);
    }
}
