import 'server-only';

import { getTranslations } from 'next-intl/server';

import type { TrailLink } from '~/components/page/trail';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import {
    BreadcrumbKind,
    breadcrumbOf,
    type BreadcrumbPage,
    type Crumb,
} from '~/features/findability';
import { routes } from '~/lib/routes';
import type { RecordView } from '~/server/content-parts';
import type { ArticleSummary } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import type { PageContent } from '~/views/types';

import { openingOf } from './opening-of';
import { firstBlock } from './page-blocks';

type Breadcrumb = ReturnType<typeof breadcrumbOf>;

function crumbOf(page: RecordView | null): Crumb | null {
    return page?.address ? { address: page.address, name: page.name } : null;
}

async function readBreadcrumb(page: BreadcrumbPage): Promise<Breadcrumb> {
    const [{ order }, common, t] = await Promise.all([
        readPageLinks(),
        getTranslations('common'),
        getTranslations('pages'),
    ]);
    return breadcrumbOf(page, {
        homeName: common('home'),
        orderPage: crumbOf(order) ?? {
            address: USUAL_ADDRESSES.order,
            name: t('orderFood'),
        },
    });
}

export async function readPageBreadcrumb({
    address,
    blocks,
    id,
    title,
}: PageContent): Promise<Breadcrumb> {
    if (address === routes.home) {
        return readBreadcrumb({ kind: BreadcrumbKind.Home });
    }
    const { welcome } = await readPageLinks();
    const name =
        welcome?.id === id
            ? openingOf(firstBlock(blocks, 'shop-hero'), { title }).title
            : title;
    return readBreadcrumb({
        above: [],
        current: { address, name },
        kind: BreadcrumbKind.Page,
    });
}

export async function readArticleBreadcrumb({
    address,
    title,
}: Pick<ArticleSummary, 'address' | 'title'>): Promise<Breadcrumb> {
    const { articles } = await readPageLinks();
    return readBreadcrumb({
        articlesPage: crumbOf(articles),
        current: { address, name: title },
        kind: BreadcrumbKind.Article,
    });
}

export function trailOf({ links }: Breadcrumb): TrailLink[] {
    return links.map(({ address, name }) => ({
        title: name,
        url: address ?? undefined,
    }));
}
