import 'server-only';

import type { TrailLink } from '~/components/page/trail';
import {
    type BreadcrumbPage,
    breadcrumbOf,
    type Crumb,
} from '~/features/findability';
import { readPageLinks, type RecordView } from '~/server/content';

const ORDER_PAGE: Crumb = { address: '/producten/', name: 'Eten bestellen' };

export function crumbOf(page: RecordView | null): Crumb | null {
    return page?.address ? { address: page.address, name: page.name } : null;
}

export async function readTrail(page: BreadcrumbPage): Promise<TrailLink[]> {
    const { order } = await readPageLinks();
    const { links } = breadcrumbOf(page, crumbOf(order) ?? ORDER_PAGE);
    return links.map(({ address, name }) => ({
        title: name,
        url: address ?? undefined,
    }));
}
