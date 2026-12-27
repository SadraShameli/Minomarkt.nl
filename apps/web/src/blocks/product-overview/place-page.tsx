import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { SearchParams } from 'nuqs/server';

import { environment } from '~/environment';
import { readPageFacts } from '~/features/dish/page/page-facts';
import {
    categoryMetadata,
    type MetadataFacts,
    missingMetadata,
    organizationNode,
    StructuredData,
    tagMetadata,
    termMetadata,
    websiteNode,
} from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { readCatalogueBase } from '~/features/menu/catalogue/read-catalogue';
import {
    askedPage,
    type CataloguePlace,
    pathOfPlace,
    type PlaceKind,
    placeOfPath,
} from '~/features/menu/catalogue/selection';
import {
    findPlace,
    PlaceSort,
    placeTexts,
} from '~/features/menu/catalogue/term-texts';
import { pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readPageLinks } from '~/server/content/page-links';
import { readPageById } from '~/server/content/pages';
import { readSite } from '~/server/content/site';
import { readSettings } from '~/server/shop';
import { Blocks } from '~/views/render-blocks';
import type { PageContent } from '~/views/types';

import { OrderPage } from './order-page';

interface PlacePageProps {
    readonly address: string;
    readonly kind: PlaceKind;
    readonly path?: string;
    readonly searchParams: Promise<SearchParams>;
}

async function readPlace(kind: PlaceKind, address: string) {
    await connection();
    const [{ book, menu, orderPageName }, settings] = await Promise.all([
        readCatalogueBase(),
        readSettings(),
    ]);
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    const place: CataloguePlace | null = placeOfPath(
        pathOfPlace({ address, kind }, book),
        book,
    );
    const found = place && findPlace(place, menu);
    return {
        book,
        found,
        menu,
        orderPageName,
        place,
        town: settings.company.address,
    };
}

async function readOrderPage(
    name: string,
    address: string,
): Promise<PageContent> {
    const { order } = await readPageLinks();
    const page = order && (await readPageById(order.id));
    return page && !page.needsPassword
        ? page
        : { address, blocks: [], id: 'order-page', text: null, title: name };
}

export async function describePlace({
    address,
    kind,
    searchParams,
}: PlacePageProps): Promise<Metadata> {
    const [{ found, menu, town }, site, asked, language] = await Promise.all([
        readPlace(kind, address),
        readSite(),
        searchParams,
        readInLanguage(),
    ]);
    if (found === null) {
        return missingMetadata(language);
    }
    const facts: MetadataFacts = {
        ...language,
        place: town,
        site,
        siteAddress: environment.SITE_ADDRESS,
    };
    const pageNumber = askedPage(asked);
    switch (found.kind) {
        case PlaceSort.Category: {
            return categoryMetadata(
                {
                    ...found.category,
                    paths: pathsOfItem(
                        found.category,
                        routes.category,
                        menu.addresses,
                    ),
                },
                facts,
                pageNumber,
            );
        }
        case PlaceSort.Tag: {
            return tagMetadata(
                {
                    ...found.tag,
                    paths: pathsOfItem(
                        found.tag,
                        routes.tag,
                        menu.addresses,
                    ),
                },
                facts,
                pageNumber,
            );
        }
        case PlaceSort.Term: {
            return termMetadata(
                {
                    ...found.term,
                    paths: pathsOfItem(
                        found.term,
                        routes[found.term.kind],
                        menu.addresses,
                    ),
                },
                facts,
                pageNumber,
            );
        }
    }
}

export async function PlacePage({
    address,
    kind,
    path,
    searchParams,
}: PlacePageProps) {
    const { book, found, orderPageName, place, town } = await readPlace(
        kind,
        address,
    );
    if (found === null || place === null) {
        notFound();
    }
    const [{ shop }, page, headings] = await Promise.all([
        readPageFacts(),
        readOrderPage(orderPageName, book.orderPage),
        getTranslations('menu.headings'),
    ]);

    return (
        <main>
            <OrderPage
                Blocks={Blocks}
                page={page}
                path={path ?? pathOfPlace(place, book)}
                place={place}
                placeTexts={placeTexts(found, town, headings, shop)}
                searchParams={searchParams}
            />
            <StructuredData
                address={pathOfPlace(place, book)}
                nodes={[organizationNode(shop), websiteNode(shop)]}
            />
        </main>
    );
}

interface PlaceRouteProps {
    readonly params: Promise<Readonly<Record<string, string>>>;
    readonly searchParams: Promise<SearchParams>;
}

export function placeRoute(kind: PlaceKind) {
    async function propsOf({
        params,
        searchParams,
    }: PlaceRouteProps): Promise<PlacePageProps> {
        const [address = ''] = Object.values(await params);
        return { address: decodeURIComponent(address), kind, searchParams };
    }

    return {
        describe: async (props: PlaceRouteProps) =>
            describePlace(await propsOf(props)),
        Page: async (props: PlaceRouteProps) => (
            <PlacePage {...await propsOf(props)} />
        ),
    };
}
