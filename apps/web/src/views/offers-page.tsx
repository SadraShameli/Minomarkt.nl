import { isProblem } from '@minomarkt/shared/shapes/answers';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { PartMessages } from '~/components/part-messages';
import { shopText } from '~/content/utilities/packages-page-texts';
import {
    readMetadataFacts,
    readPageFacts,
    trailOf,
} from '~/features/dish/page/page-facts';
import {
    BreadcrumbKind,
    breadcrumbNode,
    breadcrumbOf,
    listNode,
    organizationNode,
    packagesMetadata,
    restaurantNode,
    StructuredData,
    websiteNode,
} from '~/features/findability';
import { MenuNowPlace } from '~/features/menu';
import { OffersScreen, readOffers } from '~/features/offers';
import { routes } from '~/lib/routes';
import { readGlobal } from '~/server/content/site';
import { readFixedTitleLanguages } from '~/server/content/title-languages';
import { readSettings } from '~/server/shop';

const OffersPageFields = z.object({
    googleText: z.string().nullable(),
    text: z.string().nullable(),
    title: z.string().nullable(),
});

async function readTexts() {
    const [fields, settings, locale, { pages }] = await Promise.all([
        readGlobal('offers-page', OffersPageFields),
        readSettings(),
        getLocale(),
        getMessages(),
    ]);
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    const { city, locality } = settings.company.address;
    const words = {
        name: SHOP_NAME,
        town: (locale === DEFAULT_LOCALE && locality) || city,
    };
    return {
        googleText: shopText(fields.googleText, pages.offers.googleText, words),
        text: shopText(fields.text, pages.offers.text, words),
        title: shopText(fields.title, pages.offers.title, words),
    };
}

export async function describeOffers(): Promise<Metadata> {
    const [texts, facts, { coming, running }, titleLanguages] =
        await Promise.all([
            readTexts(),
            readMetadataFacts(),
            readOffers(),
            readFixedTitleLanguages('offers-page'),
        ]);
    const [first] = [...running, ...coming];
    return packagesMetadata(
        {
            address: routes.offers,
            description: texts.googleText,
            photo: first?.dish.photo ?? null,
            title: texts.title,
            titleLanguages,
        },
        facts,
    );
}

export async function OffersPage() {
    const [texts, offers, { homeName, orderPage, shop }, t] = await Promise.all(
        [readTexts(), readOffers(), readPageFacts(), getTranslations('offers')],
    );
    const breadcrumb = breadcrumbOf(
        {
            above: [],
            current: { address: routes.offers, name: t('label') },
            kind: BreadcrumbKind.Page,
        },
        { homeName, orderPage },
    );

    return (
        <main>
            <PartMessages parts={['cart', 'offers']}>
                <MenuNowPlace>
                    <OffersScreen
                        offers={offers}
                        text={texts.text}
                        title={texts.title}
                        trail={trailOf(breadcrumb)}
                    />
                </MenuNowPlace>
            </PartMessages>
            <StructuredData
                address={routes.offers}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    listNode(
                        routes.offers,
                        offers.running.map(({ dish }) => ({
                            address: routes.dish(dish),
                            name: dish.name,
                        })),
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(breadcrumb, shop),
                ]}
            />
        </main>
    );
}
