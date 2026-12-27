import 'server-only';

import type { CartDays } from '@minomarkt/shared/cart-days';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import {
    type FactSettings,
    type InLanguage,
    type OrderingFact,
    orderingFacts,
} from '~/blocks/ordering-facts/facts-from-settings';
import { readFactLanguage } from '~/blocks/ordering-facts/read-fact-language';
import { shownDishes } from '~/blocks/product-selection/product-selection';
import type { PageLink } from '~/components/page/arrow-link';
import type { TrailLink } from '~/components/page/trail';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { routes } from '~/lib/routes';
import type { ContentBlock } from '~/server/content-view';
import { readPageLinks } from '~/server/content/page-links';
import { readPage } from '~/server/content/pages';
import { readMenu, readSettings } from '~/server/shop';
import { type HomeSteps, stepsOf } from '~/views/home/home-data';
import { actionOf } from '~/views/parts/actions';
import { LinkValue, ShopItemIds, Words } from '~/views/parts/block-values';
import { openingOf, type OpeningWords } from '~/views/parts/opening-of';
import { firstBlock, otherBlocks } from '~/views/parts/page-blocks';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { PageContent } from '~/views/types';

import type { Offer } from './welcome-state';

const MOST_DISHES = 6;
const NO_STEPS: HomeSteps = { items: [], title: '' };

const OfferValues = z.object({
    benefits: z
        .array(z.object({ text: Words }))
        .nullish()
        .transform((rows) =>
            (rows ?? []).map(({ text }) => text).filter(Boolean),
        ),
    text: Words,
    title: Words,
});
const SelectionValues = z.object({
    button: LinkValue,
    dishes: ShopItemIds,
    text: Words,
    title: Words,
});
const FactsValues = z.object({ title: Words });

export interface WelcomeFavourites {
    readonly dishes: readonly DishCard[];
    readonly link: PageLink | undefined;
    readonly text: string;
    readonly title: string;
}

export interface WelcomeData {
    readonly benefits: {
        readonly items: readonly string[];
        readonly text: string;
        readonly title: string;
    };
    readonly days: CartDays;
    readonly depositMode: DepositMode;
    readonly deliveryUrl: string;
    readonly facts: {
        readonly items: readonly OrderingFact[];
        readonly title: string;
    } | null;
    readonly favourites: WelcomeFavourites | null;
    readonly offer: Offer | null;
    readonly opening: OpeningWords;
    readonly order: PageLink;
    readonly remembers: boolean;
    readonly rest: readonly ContentBlock[];
    readonly steps: HomeSteps;
    readonly trail: readonly TrailLink[];
}

async function readSteps(): Promise<HomeSteps> {
    const home = await readPage(routes.home);
    const block =
        home === null || home.needsPassword
            ? null
            : firstBlock(home.blocks, PageBlock.Home);
    return block === null ? NO_STEPS : stepsOf(block);
}

async function readFavourites(
    block: ContentBlock | null,
): Promise<WelcomeFavourites | null> {
    if (block === null) {
        return null;
    }
    const { button, dishes, text, title } = SelectionValues.parse(block);
    const menu = answerOrNull(await readMenu());
    return {
        dishes: shownDishes(dishes, menu?.dishes ?? []).slice(0, MOST_DISHES),
        link: actionOf(button) ?? undefined,
        text,
        title,
    };
}

function factsOf(
    block: ContentBlock | null,
    settings: FactSettings,
    language: InLanguage,
) {
    return (
        block && {
            items: orderingFacts(settings, language),
            title: FactsValues.parse(block).title,
        }
    );
}

export async function readWelcome(
    block: ContentBlock,
    page: PageContent,
): Promise<WelcomeData | null> {
    const { blocks, id } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const selection = firstBlock(blocks, 'product-selection');
    const facts = firstBlock(blocks, 'ordering-facts');
    const [favourites, links, settings, steps, t, trail] = await Promise.all([
        readFavourites(selection),
        readPageLinks(),
        readSettings().then(answerOrNull),
        readSteps(),
        getTranslations('cart.welcome'),
        readPageBreadcrumb(page).then(trailOf),
    ]);
    if (settings === null) {
        return null;
    }
    const { benefits, text, title } = OfferValues.parse(block);
    const { welcome } = settings;
    return {
        benefits: { items: benefits, text, title: title || t('title') },
        days: {
            cartDays: settings.ordering.cartDays,
            cartDaysAccount: settings.ordering.cartDaysAccount,
        },
        deliveryUrl: settings.restaurant.deliveryUrl,
        depositMode: settings.ordering.depositMode,
        facts: factsOf(facts, settings, await readFactLanguage()),
        favourites,
        offer: welcome.enabled ? welcome : null,
        opening: openingOf(hero, page),
        order: {
            title: t('order'),
            url: links.menu?.address ?? USUAL_ADDRESSES.menu,
        },
        remembers: welcome.enabled && (links.welcome?.id ?? id) === id,
        rest: otherBlocks(blocks, [hero, block, selection, facts]),
        steps,
        trail,
    };
}
