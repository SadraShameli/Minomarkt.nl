import 'server-only';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { DepositMode } from '@minomarkt/shared/values/order';
import { getLocale, getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { shownPackages } from '~/blocks/bundle/bundle';
import { DrawingName } from '~/components/drawings/names';
import type { PageAction } from '~/components/page/page-actions';
import type { Step } from '~/components/page/step-list';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { type PackageCardFacts, packageCardFacts } from '~/features/menu';
import type { Translator } from '~/lib/i18n/translator';
import type { ContentBlock } from '~/server/content-view';
import { type ArticleSummary, readArticles } from '~/server/content/articles';
import { readMenu, readSettings, readStatus } from '~/server/shop';
import { actionOf } from '~/views/parts/actions';
import {
    LinkValue,
    PhotoValue,
    ShopItemIds,
    Words,
} from '~/views/parts/block-values';
import { type Fact, FactValues } from '~/views/parts/fact-values';
import { shownPart } from '~/views/parts/page-blocks';
import { quotesOf, type ShownQuote } from '~/views/parts/quotes-of';
import { answerOrNull } from '~/views/parts/shop-answer';

import { type DishGroup, dishGroups } from './dish-groups';
import { type GoogleRating, googleRating } from './google-rating';

const STEP_DRAWINGS = [
    ['first', DrawingName.Pizza],
    ['second', DrawingName.Clock],
    ['third', DrawingName.Bag],
] as const;

const QUOTE_DRAWINGS = [
    DrawingName.Burger,
    DrawingName.Wrap,
    DrawingName.Butcher,
] as const;

const StepValue = z.object({ text: Words, title: Words });

const HomeValues = z.object({
    dishes: ShopItemIds,
    shop: z.object({ facts: FactValues, photo: PhotoValue, text: Words }),
    title: Words,
});
const ArticlesValues = z.object({ title: Words });
const CateringValues = z.object({
    button: LinkValue,
    facts: FactValues,
    photo: PhotoValue,
    text: Words,
    title: Words,
});
const ReviewsValues = z.object({
    rating: z.number().nullable(),
    ratingText: Words,
});
const StepsValues = z.object({
    first: StepValue,
    second: StepValue,
    third: StepValue,
    title: Words,
});

export interface HomeShop {
    readonly facts: readonly Fact[];
    readonly photo: PhotoView | null;
    readonly status: ShopStatus | null;
    readonly text: string;
}

export interface HomeCatering {
    readonly facts: readonly Fact[];
    readonly link: PageAction | null;
    readonly photo: PhotoView | null;
    readonly text: string;
    readonly title: string;
}

export interface HomeQuote extends ShownQuote {
    readonly drawing: DrawingName;
}

export interface HomeReviews {
    readonly googleUrl: string;
    readonly photo: PhotoView | null;
    readonly quotes: readonly HomeQuote[];
    readonly rating: GoogleRating | null;
}

export interface HomeSteps {
    readonly items: readonly Step[];
    readonly title: string;
}

export interface HomeData {
    readonly articles: {
        readonly items: readonly ArticleSummary[];
        readonly title: string;
    };
    readonly catering: HomeCatering | null;
    readonly deals: readonly PackageCardFacts[];
    readonly depositMode: DepositMode;
    readonly groups: readonly DishGroup[];
    readonly reviews: HomeReviews | null;
    readonly shop: HomeShop;
    readonly steps: HomeSteps;
    readonly title: string;
}

export function addressSentence(
    { city, locality, street }: CompanyForSite['address'],
    t: Translator<'pages.home'>,
): string {
    if (street === '' || city === '') {
        return '';
    }
    return locality.trim() === ''
        ? t('address', { city, street })
        : t('addressInCentre', { centre: locality, city, street });
}

export function stepsOf(block: ContentBlock): HomeSteps {
    const part = shownPart(block.steps);
    if (part === null) {
        return { items: [], title: '' };
    }
    const { title, ...steps } = StepsValues.parse(part);
    return {
        items: STEP_DRAWINGS.map(([name, drawing]) => ({
            drawing,
            ...steps[name],
        })).filter((step) => step.title !== '' || step.text !== ''),
        title,
    };
}

async function reviewsOf(
    block: ContentBlock,
): Promise<Pick<HomeReviews, 'quotes' | 'rating'> | null> {
    const part = shownPart(block.reviews);
    if (part === null) {
        return null;
    }
    const { rating: number, ratingText } = ReviewsValues.parse(part);
    const rating = googleRating(number, ratingText, await getLocale());
    const quotes = (await quotesOf(part)).map((quote, place) => ({
        ...quote,
        drawing: QUOTE_DRAWINGS[place] ?? DrawingName.Wrap,
    }));
    return rating === null && quotes.length === 0 ? null : { quotes, rating };
}

function cateringOf(block: ContentBlock): HomeCatering | null {
    const part = shownPart(block.catering);
    if (part === null) {
        return null;
    }
    const { button, ...shown } = CateringValues.parse(part);
    return { ...shown, link: actionOf(button) };
}

async function articlesOf(block: ContentBlock): Promise<HomeData['articles']> {
    const part = shownPart(block.articles);
    return part === null
        ? { items: [], title: '' }
        : {
              items: await readArticles(),
              title: ArticlesValues.parse(part).title,
          };
}

export async function readHomeData(
    block: ContentBlock,
    pageTitle: string,
): Promise<HomeData> {
    const { dishes, shop, title } = HomeValues.parse(block);
    const [menu, settings, status, articles, reviews, t] = await Promise.all([
        readMenu().then(answerOrNull),
        readSettings().then(answerOrNull),
        readStatus().then(answerOrNull),
        articlesOf(block),
        reviewsOf(block),
        getTranslations('pages.home'),
    ]);
    const groups = menu === null ? [] : dishGroups(menu, dishes, t);
    return {
        articles,
        catering: cateringOf(block),
        deals: shownPackages([], menu?.packages ?? []).map((offered) =>
            packageCardFacts(offered, menu?.dishes ?? []),
        ),
        depositMode: settings?.ordering.depositMode ?? DepositMode.Off,
        groups,
        reviews: reviews && {
            ...reviews,
            googleUrl: settings?.reviews.googleUrl ?? '',
            photo: groups[0]?.dishes[0]?.photo ?? null,
        },
        shop: {
            ...shop,
            status,
            text: [
                settings === null
                    ? ''
                    : addressSentence(settings.company.address, t),
                shop.text,
            ]
                .filter(Boolean)
                .join(' '),
        },
        steps: stepsOf(block),
        title: title || pageTitle,
    };
}
