import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useQueries } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';

import { pagePerson } from '~/admin/components/access/page-person';

export const PAGE_OF_ZONE = {
    'customer.details': /^\/customers\/[^/]+/,
    'order.details': /^\/orders\/[^/]+/,
    'order.list': /^\/orders$/,
    'product.details': /^\/products\/[^/]+/,
    'product.list': /^\/products$/,
    'promotion.details': /^\/promotions\/[^/]+/,
    'promotion.list': /^\/promotions$/,
} as const;

const ZONES = Object.entries(PAGE_OF_ZONE);

function layoutKeyOf(zone: string) {
    return [['layouts'], 'configuration', zone] as const;
}

async function readLayout(zone: string): Promise<unknown> {
    const answer = await pagePerson.ask(
        `/admin/layouts/${zone}/configuration`,
    );
    if (!answer.ok) {
        throw new Error(`The layout of ${zone} was not given`);
    }
    return answer.json();
}

export default function LayoutFirst() {
    const { pathname } = useLocation();
    const layouts = useQueries({
        queries: ZONES.map(([zone]) => ({
            queryFn: () => readLayout(zone),
            queryKey: layoutKeyOf(zone),
        })),
    });
    const isWaiting = ZONES.some(
        ([, page], place) =>
            page.test(pathname) && layouts[place]?.isPending === true,
    );
    return isWaiting ? <style>{'main{visibility:hidden}'}</style> : null;
}

export const config = defineWidgetConfig({
    id: 'layout-first',
    zone: 'topbar',
});
