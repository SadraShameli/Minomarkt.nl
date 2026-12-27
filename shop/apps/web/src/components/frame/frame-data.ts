import 'server-only';

import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { dayOf } from '@minomarkt/shared/dates';
import { captureException } from '@sentry/nextjs';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import * as z from 'zod';

import { SLOTS } from '~/app/(site)/slots';
import { MenuPlace } from '~/content/collections/menus';
import { LinkKind } from '~/content/fields/link';
import {
    type LinkView,
    type LogoView,
    type MenuItemView,
    type PageLinksView,
    readGlobal,
    readLogos,
    readMenus,
    readPageLinks,
} from '~/server/content';
import { addressOf } from '~/server/content-address';
import { routeAddress } from '~/components/map/shop-map';
import { pickupSummary } from '~/components/page/opening-text';
import { readMenu, readSettings, readStatus } from '~/server/shop';

import { type HeaderMenu, navigationOf } from './navigation';
import { type PageAddresses, USUAL_ADDRESSES } from './page-addresses';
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

const HOME_ADDRESS = '/';
const NO_MENU: HeaderMenu = {
    categories: [],
    dishes: [],
    packages: [],
};

function fixedItem(text: string, address: string): MenuItemView {
    return {
        children: [],
        description: '',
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

const FIXED_ITEMS = [
    fixedItem('Menu', USUAL_ADDRESSES.menu),
    fixedItem('Contact', USUAL_ADDRESSES.contact),
];

async function readOrNull<Found>(
    read: () => Promise<Found>,
): Promise<Found | null> {
    try {
        return await read();
    } catch (error) {
        unstable_rethrow(error);
        captureException(error);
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
        captureException(
            new Error(`The frame got the refusal ${answer.code}.`),
        );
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
    return choices?.newsletterForm && SLOTS.newsletterForm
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

function pagesOf(
    links: PageLinksView | null,
    phone: string,
): PageAddresses {
    if (links === null) {
        return USUAL_ADDRESSES;
    }
    const order = links.order?.address ?? USUAL_ADDRESSES.order;

    return {
        contact:
            links.contact?.address ??
            (phone === '' ? HOME_ADDRESS : `tel:${phone}`),
        menu: links.menu?.address ?? order,
        order,
        shop: links.shop?.address ?? null,
    };
}

export const readFrame = cache(async (): Promise<FrameData> => {
    const [
        settings,
        status,
        menu,
        menus,
        sections,
        pageLinks,
        choices,
        logos,
    ] = await Promise.all([
        askOrNull(readSettings),
        askOrNull(readStatus),
        askOrNull(readMenu),
        readOrNull(readMenus),
        readOrNull(async () => (await SLOTS.menuSections?.()) ?? []),
        readOrNull(readPageLinks),
        readOrNull(() => readGlobal('footer', FooterChoices)),
        readOrNull(readLogos),
    ]);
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
            links: linksOf(menus?.[MenuPlace.Footer] ?? FIXED_ITEMS),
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
                items: menus?.[MenuPlace.Main] ?? FIXED_ITEMS,
                menu: headerMenuOf(menu ?? NO_MENU),
                orderPage: pages.order,
                sections: sections ?? [],
            }),
            shopName: SHOP_NAME,
            visit: company && {
                address: `${company.address.street} in ${company.address.city}`,
                hours: pickupSummary(hours?.days ?? []),
            },
        },
        pages,
    };
});
