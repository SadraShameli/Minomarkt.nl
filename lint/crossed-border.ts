import { posix } from 'node:path';

export const Border = {
    Feature: 'feature',
    Module: 'module',
} as const;

export type Border = (typeof Border)[keyof typeof Border];

const APP = /^apps\/(?:medusa|web)\//;
const SITE_FOLDER = 'apps/web/';
const FEATURE = /^apps\/web\/(?:src|tests)\/features\/([^/]+)/;
const MODULE = /^apps\/medusa\/(?:src|tests)\/modules\/([^/]+)\//;
const FILE_ENDING = /(?:\/index)?(?:\.[cm]?[jt]sx?)?$/;

const OPEN_TO_FEATURES: ReadonlySet<string> = new Set([
    'apps/web/src/features/account/account-dashboard',
    'apps/web/src/features/account/frame/sections',
    'apps/web/src/features/cart/cart-answer',
    'apps/web/src/features/cart/page/cart-screen',
    'apps/web/src/features/cart/server/cart-actions',
    'apps/web/src/features/cart/server/cart-calls',
    'apps/web/src/features/cart/server/cart-cookie',
    'apps/web/src/features/cart/server/join-cart',
    'apps/web/src/features/cart/server/load-cart',
    'apps/web/src/features/cart/welcome/keep-visit',
    'apps/web/src/features/cart/welcome/welcome-screen',
    'apps/web/src/features/checkout/checkout-parts',
    'apps/web/src/features/checkout/checkout-screen',
    'apps/web/src/features/checkout/place-order',
    'apps/web/src/features/checkout/steps-done',
    'apps/web/src/features/checkout/summary-dishes',
    'apps/web/src/features/consent/choice',
    'apps/web/src/features/consent/consent',
    'apps/web/src/features/consent/write-cookie',
    'apps/web/src/features/dish/page/page-facts',
    'apps/web/src/features/error-reports/early-errors',
    'apps/web/src/features/error-reports/report-request-error',
    'apps/web/src/features/error-reports/source-maps',
    'apps/web/src/features/error-reports/start-server',
    'apps/web/src/features/measuring/private-address',
    'apps/web/src/features/menu-designs/board/board-page',
    'apps/web/src/features/menu-designs/menu/load-designs',
    'apps/web/src/features/menu-designs/words',
    'apps/web/src/features/menu/card',
    'apps/web/src/features/menu/catalogue/catalogue-screen',
    'apps/web/src/features/menu/catalogue/catalogue-trail',
    'apps/web/src/features/menu/catalogue/read-catalogue',
    'apps/web/src/features/menu/catalogue/selection',
    'apps/web/src/features/menu/catalogue/term-texts',
    'apps/web/src/features/menu/direct-order-field',
    'apps/web/src/features/menu/order-actions',
    'apps/web/src/features/order-again/message-cookie',
    'apps/web/src/features/order-again/order-again-messages',
    'apps/web/src/features/order/order-buttons',
    'apps/web/src/features/order/pay/card-settings',
    'apps/web/src/features/order/pay/pay-address',
    'apps/web/src/features/order/pay/ways-to-pay',
    'apps/web/src/features/pickup-status/order-hint',
    'apps/web/src/features/pickup-status/pass-cookie',
    'apps/web/src/features/search/content/page-records',
    'apps/web/src/features/search/server',
]);

const OPEN_TO_MODULES: ReadonlySet<string> = new Set([
    'apps/medusa/src/modules/system/settings/read',
    'apps/medusa/src/modules/system/settings/row',
]);

const JOINING_READERS: ReadonlySet<string> = new Set([
    'apps/medusa/src/modules/orders/paid-before.ts',
    'apps/medusa/src/modules/staff/access/print-station.ts',
    'apps/medusa/src/modules/staff/access/telegram-person.ts',
    'apps/medusa/src/modules/staff/log-overview.ts',
    'apps/medusa/src/modules/staff/overview.ts',
    'apps/medusa/src/modules/system/status/chats.ts',
    'apps/medusa/src/modules/system/status/printers.ts',
]);

function findTarget(file: string, source: string): string | undefined {
    if (source.startsWith('~/')) {
        const app = APP.exec(file)?.[0] ?? SITE_FOLDER;
        return `${app}src/${source.slice(2)}`;
    }
    return source.startsWith('.')
        ? posix.join(posix.dirname(file), source)
        : undefined;
}

export function findCrossedBorder(
    file: string,
    source: string,
): Border | undefined {
    const target = findTarget(file, source);
    if (target === undefined) {
        return undefined;
    }
    const place = target.replace(FILE_ENDING, '');
    const feature = FEATURE.exec(place);
    if (
        feature !== null &&
        feature[1] !== FEATURE.exec(file)?.[1] &&
        feature[0] !== place &&
        !OPEN_TO_FEATURES.has(place)
    ) {
        return Border.Feature;
    }
    const ownModule = MODULE.exec(file)?.[1];
    const otherModule = MODULE.exec(`${place}/`)?.[1];
    if (
        ownModule !== undefined &&
        otherModule !== undefined &&
        ownModule !== otherModule &&
        !JOINING_READERS.has(file) &&
        !OPEN_TO_MODULES.has(place)
    ) {
        return Border.Module;
    }
    return undefined;
}
