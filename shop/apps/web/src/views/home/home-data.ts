import 'server-only';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import type { DepositMode } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { type GoogleRating, googleRating } from '~/blocks/counter/google-rating';
import { DrawingName } from '~/components/drawings';
import type { PageAction } from '~/components/page/page-actions';
import type { Step } from '~/components/page/step-list';
import {
    type ArticleSummary,
    type ContentBlock,
    type LinkView,
    type OpenPage,
    readArticles,
    readPageLinks,
    type RecordView,
    type TextView,
} from '~/server/content';
import { plainText } from '~/server/content-view';
import type { PhotoView } from '~/server/photo';
import { readMenu, readSettings, readStatus } from '~/server/shop';

import { actionOf } from '../parts/actions';
import {
    LinkValue,
    PhotoValue,
    ShopItemIds,
    TextValue,
    Words,
} from '../parts/block-values';
import { type Fact, FactValues } from '../parts/facts';
import { firstBlock, otherBlocks } from '../parts/page-blocks';
import { quotesOf, type ShownQuote } from '../parts/quotes-of';
import { answerOrNull } from '../parts/shop-answer';
import { type DishGroup, dishGroups } from './dish-groups';

const STEP_DRAWINGS = [DrawingName.Pizza, DrawingName.Clock, DrawingName.Bag];
const STEP_NUMBER = /^\d+\.\s*/;
const SPACES = /\s+/g;

const Titled = z.object({ title: Words });
const SelectionValues = z.object({ dishes: ShopItemIds });
const SplitValues = z.object({
    button: LinkValue,
    facts: FactValues,
    photo: PhotoValue,
    text: TextValue,
    title: Words,
});
const StepValues = z.object({
    parts: z.array(z.object({ text: TextValue, title: Words })),
    title: Words,
});

export interface HomeBlocks {
    readonly articles: ContentBlock;
    readonly catering: ContentBlock;
    readonly counter: ContentBlock | null;
    readonly hero: ContentBlock;
    readonly quotes: ContentBlock | null;
    readonly selection: ContentBlock;
    readonly shop: ContentBlock | null;
    readonly steps: ContentBlock;
}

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
    readonly photo: PhotoView;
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
    readonly catering: HomeCatering;
    readonly depositMode: DepositMode;
    readonly groups: readonly DishGroup[];
    readonly reviews: HomeReviews | null;
    readonly shop: HomeShop;
    readonly steps: HomeSteps;
    readonly title: string;
}

function plain(text: TextView | null): string {
    return text === null
        ? ''
        : plainText(text.root).replace(SPACES, ' ').trim();
}

function pathOf(address: string): string {
    return address.replace(/[?#].*$/, '').replace(/\/$/, '');
}

function goesTo(link: LinkView | null, page: RecordView | null): boolean {
    return (
        link !== null &&
        page?.address != null &&
        pathOf(link.address) === pathOf(page.address)
    );
}

export function homeBlocks(
    blocks: readonly ContentBlock[],
    cateringPage: RecordView | null,
): HomeBlocks | null {
    const splits = blocks.filter(
        ({ blockType }) => blockType === 'split-content',
    );
    const catering =
        splits.find((block) =>
            goesTo(SplitValues.parse(block).button, cateringPage),
        ) ?? null;
    const articles = firstBlock(blocks, 'latest-articles');
    const hero = firstBlock(blocks, 'shop-hero');
    const selection = firstBlock(blocks, 'product-selection');
    const steps = firstBlock(blocks, 'split-icon');
    return articles && catering && hero && selection && steps
        ? {
              articles,
              catering,
              counter: firstBlock(blocks, 'counter'),
              hero,
              quotes: firstBlock(blocks, 'slider-quote'),
              selection,
              shop: otherBlocks(splits, [catering])[0] ?? null,
              steps,
          }
        : null;
}

export function drawingOfQuote(text: string): DrawingName {
    const words = text.toLowerCase();
    if (words.includes('burger')) {
        return DrawingName.Burger;
    }
    return words.includes('vlees') ? DrawingName.Butcher : DrawingName.Wrap;
}

export function addressSentence({
    city,
    locality,
    street,
}: CompanyForSite['address']): string {
    const place = locality.trim() === '' ? '' : `${locality}, `;
    return street === '' || city === ''
        ? ''
        : `Je vindt ons in ${place}${street} in ${city}.`;
}

export function stepsOf(block: ContentBlock): HomeSteps {
    const { parts, title } = StepValues.parse(block);
    return {
        items: STEP_DRAWINGS.flatMap((drawing, place) => {
            const part = parts[place];
            return part === undefined
                ? []
                : [
                      {
                          drawing,
                          text: plain(part.text),
                          title: part.title.replace(STEP_NUMBER, ''),
                      },
                  ];
        }),
        title,
    };
}

async function reviewsOf(
    { counter, quotes }: HomeBlocks,
    photo: PhotoView,
): Promise<HomeReviews | null> {
    const rating = counter === null ? null : googleRating(counter);
    const shown = quotes === null ? [] : await quotesOf(quotes);
    return rating === null && shown.length === 0
        ? null
        : {
              photo,
              quotes: shown.map((quote) => ({
                  ...quote,
                  drawing: drawingOfQuote(quote.text),
              })),
              rating,
          };
}

function cateringOf(block: ContentBlock): HomeCatering {
    const { button, facts, photo, text, title } = SplitValues.parse(block);
    return { facts, link: actionOf(button), photo, text: plain(text), title };
}

export async function readHomeData({
    blocks,
}: Pick<OpenPage, 'blocks'>): Promise<HomeData | null> {
    const { catering } = await readPageLinks();
    const found = homeBlocks(blocks, catering);
    if (found === null) {
        return null;
    }
    const [menu, settings, status, articles] = await Promise.all([
        readMenu().then(answerOrNull),
        readSettings().then(answerOrNull),
        readStatus().then(answerOrNull),
        readArticles(),
    ]);
    const { dishes } = SelectionValues.parse(found.selection);
    const groups = menu === null ? [] : dishGroups(menu, dishes);
    const photo = groups[0]?.dishes[0]?.photo;
    if (settings === null || photo === undefined) {
        return null;
    }
    const shop = found.shop === null ? null : SplitValues.parse(found.shop);
    return {
        articles: {
            items: articles,
            title: Titled.parse(found.articles).title,
        },
        catering: cateringOf(found.catering),
        depositMode: settings.ordering.depositMode,
        groups,
        reviews: await reviewsOf(found, photo),
        shop: {
            facts: shop?.facts ?? [],
            photo: shop?.photo ?? null,
            status,
            text: [
                addressSentence(settings.company.address),
                plain(shop?.text ?? null),
            ]
                .filter(Boolean)
                .join(' '),
        },
        steps: stepsOf(found.steps),
        title: Titled.parse(found.hero).title,
    };
}
