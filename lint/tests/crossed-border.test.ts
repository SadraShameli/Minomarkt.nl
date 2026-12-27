import { describe, expect, it } from 'vitest';

import { Border, findCrossedBorder } from '../crossed-border.ts';

const CART = 'apps/web/src/features/cart/cart-lines.tsx';
const PAGE = 'apps/web/src/app/(site)/menu/page.tsx';
const POINTS = 'apps/medusa/src/modules/points/service.ts';
const STAFF_OVERVIEW = 'apps/medusa/src/modules/staff/overview.ts';
const WORKFLOW = 'apps/medusa/src/workflows/orders/place-order.ts';

describe('features', () => {
    it.each([
        [CART, '~/features/menu'],
        [CART, '~/features/menu/index.ts'],
        [CART, '~/features/menu/order-actions'],
        [CART, '~/features/search/server/index.ts'],
        [CART, '~/features/consent/choice'],
        [CART, '~/features/order/pay/pay-address'],
        ['apps/web/src/proxy.ts', '~/features/measuring/private-address'],
        [
            'apps/web/next.config.ts',
            './src/features/error-reports/source-maps.ts',
        ],
        [
            'apps/web/src/blocks/menu-book/sections.ts',
            '~/features/menu/card',
        ],
        [CART, '~/features/cart/server/change-cart'],
        [CART, './coupon-form'],
        [CART, '../menu'],
        [CART, '~/components/ui/button'],
        [CART, 'react'],
        [PAGE, '~/features/menu'],
        ['apps/web/tests/features/cart/a.test.ts', '~/features/cart/change'],
    ])('%s may use %s', (file, source) => {
        expect(findCrossedBorder(file, source)).toBeUndefined();
    });

    it.each([
        [CART, '~/features/menu/dish-card'],
        [CART, '../menu/dish-card.tsx'],
        [CART, '~/features/menu/server/read-menu'],
        [CART, '~/features/consent/notice/root'],
        [PAGE, '~/features/menu/dish-card'],
        [PAGE, '~/features/menu/card/menu-card'],
    ])('%s may not use %s', (file, source) => {
        expect(findCrossedBorder(file, source)).toBe(Border.Feature);
    });
});

describe('modules', () => {
    it.each([
        [POINTS, './models/points-entry'],
        [POINTS, '../system/settings/read'],
        [POINTS, '../system/settings/row.ts'],
        [STAFF_OVERVIEW, '../system/service.ts'],
        [POINTS, '~/lib/locks'],
        [POINTS, '~/modules/points/models/points-entry'],
        [POINTS, '~/modules/system/settings/read'],
        [POINTS, '../index'],
        [WORKFLOW, '~/modules/points/service'],
        [WORKFLOW, '~/modules/coupons'],
    ])('%s may use %s', (file, source) => {
        expect(findCrossedBorder(file, source)).toBeUndefined();
    });

    it.each([
        [POINTS, '../coupons'],
        [POINTS, '~/modules/coupons/service'],
        [POINTS, '../coupons/service.ts'],
        [POINTS, '../system/service'],
    ])('%s may not use %s', (file, source) => {
        expect(findCrossedBorder(file, source)).toBe(Border.Module);
    });
});
