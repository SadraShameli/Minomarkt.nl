import 'server-only';

import { captureError } from '@minomarkt/observability/logger';
import { dayOf } from '@minomarkt/shared/dates';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { getTranslations } from 'next-intl/server';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import * as z from 'zod';

import { readMenuSections } from '~/blocks/menu-book/sections';
import { routeAddress } from '~/components/map/shop-map';
import { MenuPlace } from '~/content/collections/menus';
import { LinkKind } from '~/content/fields/link';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';
import type { LinkView } from '~/server/content-view';
import { type MenuItemView, readMenus } from '~/server/content/menus';
import { type PageLinksView, readPageLinks } from '~/server/content/page-links';
import { type LogoView, readLogos } from '~/server/content/quotes-and-logos';
import { readGlobal } from '~/server/content/site';
import { readMenu, readSettings, readStatus } from '~/server/shop';

import { type HeaderMenu, navigationOf } from './navigation';
import type { PageAddresses } from './page-addresses';
import type { SiteFooterProps } from './site-footer';
import type { SiteHeaderProps } from './site-header';

export interface FrameData {
    readonly bar: {
        readonly deliveryUrl: string;
        readonly isOrderingOn: boolean;
    };
    readonly footer: Omit<SiteFooterProps, 'newsletterForm'>;
    readonly header: SiteHeaderProps;
    readonly pages: PageAddresses;
}

const Tick = z
    .boolean()
    .nullish()
    .transform((on) => on === true);
const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');

const FooterChoices = z.object({
    largeLogo: Photo.nullish(),
    logos: z
        .array(z.object({ id: z.string() }))
        .nullish()
        .transform((logos) => logos ?? []),
    newsletterForm: Tick,
    newsletterText: Words,
    newsletterTitle: Words,
    settings: z.object({
        showLogo: Tick,
        showLogos: Tick,
        showSocials: Tick,
    }),
});

type FooterChoices = z.infer<typeof FooterChoices>;

const NO_MENU: HeaderMenu = {
    categories: [],
    dishes: [],
    packages: [],
};

function fixedItem(text: string, address: string): MenuItemView {
    return {
        children: [],
        link: {
            address,
            id: null,
            kind: 'own_address',
            look: null,
            newTab: false,
            text,
        },
        overviewText: '',
        photo: null,
        showMenuSections: false,
        showPackages: false,
    };
}

function fixedItems(t: Translator<'frame'>): MenuItemView[] {
    return [
        fixedItem(t('menu'), USUAL_ADDRESSES.menu),
        fixedItem(t('contact'), USUAL_ADDRESSES.contact),
    ];
}

async function readOrNull<Found>(
    read: () => Promise<Found>,
): Promise<Found | null> {
    try {
        return await read();
    } catch (error) {
        unstable_rethrow(error);
        captureError(error, { tag: 'frame' });
        return null;
    }
}

async function askOrNull<Found extends object>(
    ask: () => Promise<Found | Refusal>,
): Promise<Found | null> {
    const answer = await readOrNull(ask);
    if (answer === null) {
        return null;
    }
    if (isProblem(answer)) {
        captureError(new Error(`The frame got the refusal ${answer.code}.`), {
            tag: 'frame',
        });
        return null;
    }
    return answer;
}

function linksOf(items: readonly MenuItemView[]): LinkView[] {
    return items
        .map(({ link }) => link)
        .filter(({ address }) => address !== '');
}

function partnersOf(
    choices: FooterChoices | null,
    logos: readonly LogoView[] | null,
): LogoView[] {
    if (!choices?.settings.showLogos || !logos) {
        return [];
    }

    return choices.logos.flatMap(({ id }) => {
        const logo = logos.find((one) => one.id === id);
        return logo?.picture ? [logo] : [];
    });
}

function newsletterOf(
    choices: FooterChoices | null,
): SiteFooterProps['newsletter'] {
    return choices?.newsletterForm
        ? { text: choices.newsletterText, title: choices.newsletterTitle }
        : null;
}

function headerMenuOf({
    categories,
    dishes,
    packages,
}: HeaderMenu): HeaderMenu {
    return {
        categories: categories.map((category) => ({
            ...category,
            address: addressOf(LinkKind.Category, category.address),
        })),
        dishes,
        packages: packages.map((offered) => ({
            ...offered,
            address: addressOf(LinkKind.Package, offered.address),
        })),
    };
}

function pagesOf(links: PageLinksView | null, phone: string): PageAddresses {
    if (links === null) {
        const { contact, menu, order, shop } = USUAL_ADDRESSES;
        return { contact, menu, order, shop };
    }
    const order = links.order?.address ?? USUAL_ADDRESSES.order;

    return {
        contact:
            links.contact?.address ??
            (phone === '' ? routes.home : `tel:${phone}`),
        menu: links.menu?.address ?? order,
        order,
        shop: links.shop?.address ?? null,
    };
}

export const readFrame = cache(async (): Promise<FrameData> => {
    const [settings, status, menu, menus, sections, pageLinks, choices, logos] =
        await Promise.all([
            askOrNull(readSettings),
            askOrNull(readStatus),
            askOrNull(readMenu),
            readOrNull(readMenus),
            readOrNull(readMenuSections),
            readOrNull(readPageLinks),
            readOrNull(() => readGlobal('footer', FooterChoices)),
            readOrNull(readLogos),
        ]);
    const t = await getTranslations('frame');
    const company = settings?.company ?? null;
    const pages = pagesOf(pageLinks, company?.phone ?? '');
    const isOrderingOn = settings?.ordering.enabled ?? true;
    const hours =
        status && status.pickupHours.length > 0
            ? {
                  days: status.pickupHours,
                  now: status.now,
                  otherDays: status.otherDays,
              }
            : null;

    return {
        bar: {
            deliveryUrl: settings?.restaurant.deliveryUrl ?? '',
            isOrderingOn,
        },
        footer: {
            company,
            hours,
            largeLogo: choices?.settings.showLogo
                ? (choices.largeLogo ?? company?.logo ?? null)
                : null,
            legalLinks: linksOf(menus?.[MenuPlace.Legal] ?? []),
            links: linksOf(menus?.[MenuPlace.Footer] ?? fixedItems(t)),
            newsletter: newsletterOf(choices),
            partners: partnersOf(choices, logos),
            routeAddress: settings && routeAddress(settings.keys),
            shopName: SHOP_NAME,
            showsSocials: choices?.settings.showSocials ?? true,
            year: dayOf(new Date()).slice(0, 4),
        },
        header: {
            contactUrl: pages.contact,
            logo: company?.logo ?? null,
            items: navigationOf({
                items: menus?.[MenuPlace.Main] ?? fixedItems(t),
                menu: headerMenuOf(menu ?? NO_MENU),
                orderPage: pages.order,
                overview: t('seeAll'),
                sections: sections ?? [],
            }),
            shopName: SHOP_NAME,
        },
        pages,
    };
});
