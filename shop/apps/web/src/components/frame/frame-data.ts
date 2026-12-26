import 'server-only';

import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type {
    CompanyForSite,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { dayOf } from '@minomarkt/shared/dates';
import { captureException } from '@sentry/nextjs';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import * as z from 'zod';

import { type MenuSection, SLOTS } from '~/app/(site)/slots';
import { MenuPlace } from '~/content/collections/menus';
import {
    type LinkView,
    type LogoView,
    type MenuItemView,
    readGlobal,
    readLogos,
    readMenus,
    readPageLinks,
} from '~/server/content';
import { pickupSummary } from '~/components/page/opening-text';
import { readMenu, readSettings, readStatus } from '~/server/shop';

import type { SiteFooterProps } from './site-footer';

export interface HeaderData {
    readonly contactAddress: string;
    readonly logo: CompanyForSite['logo'];
    readonly navigation: {
        readonly items: readonly MenuItemView[];
        readonly menu: Pick<Menu, 'categories' | 'dishes' | 'packages'>;
        readonly sections: readonly MenuSection[];
    };
    readonly shopName: string;
    readonly visit: null | {
        readonly address: string;
        readonly hours: string;
    };
}

export interface FrameData {
    readonly bar: {
        readonly deliveryUrl: string;
        readonly isOrderingOn: boolean;
    };
    readonly footer: Omit<SiteFooterProps, 'newsletterForm'>;
    readonly header: HeaderData;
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

const ROUTE = 'https://google.com/maps/dir/';
const MENU_ADDRESS = '/menu/';
const CONTACT_ADDRESS = '/contact/';
const NO_MENU: HeaderData['navigation']['menu'] = {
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
    fixedItem('Menu', MENU_ADDRESS),
    fixedItem('Contact', CONTACT_ADDRESS),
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

function routeTo(settings: null | SiteSettings): null | string {
    if (!settings) {
        return null;
    }
    const { googleMapsPlaceId, googleMapsPlaceName } = settings.keys;
    const { city, postcode, street } = settings.company.address;
    const destination = googleMapsPlaceName || `${street}, ${postcode} ${city}`;
    const question = new URLSearchParams({
        api: '1',
        destination,
        ...(googleMapsPlaceId && {
            destination_place_id: googleMapsPlaceId,
        }),
    });

    return `${ROUTE}?${question.toString()}`;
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
            legalLinks: linksOf(menus?.[MenuPlace.Legal] ?? []),
            links: linksOf(menus?.[MenuPlace.Footer] ?? FIXED_ITEMS),
            newsletter: newsletterOf(choices),
            partners: partnersOf(choices, logos),
            routeAddress: routeTo(settings),
            shopName: SHOP_NAME,
            showsLogo: choices?.settings.showLogo ?? false,
            showsSocials: choices?.settings.showSocials ?? true,
            year: dayOf(new Date()).slice(0, 4),
        },
        header: {
            contactAddress: pageLinks?.contact?.address ?? CONTACT_ADDRESS,
            logo: company?.logo ?? null,
            navigation: {
                items: menus?.[MenuPlace.Main] ?? FIXED_ITEMS,
                menu: menu ?? NO_MENU,
                sections: sections ?? [],
            },
            shopName: SHOP_NAME,
            visit: company && {
                address: `${company.address.street} in ${company.address.city}`,
                hours: pickupSummary(hours?.days ?? []),
            },
        },
    };
});
