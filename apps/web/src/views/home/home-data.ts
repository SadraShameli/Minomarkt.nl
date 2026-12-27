import 'server-only';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { DepositMode } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import {
    type GoogleRating,
    googleRating,
} from '~/blocks/counter/google-rating';
import { DrawingName } from '~/components/drawings/names';
import type { PageAction } from '~/components/page/page-actions';
import type { Step } from '~/components/page/step-list';
import type { PhotoView } from '~/content/photo-from-media';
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
import { readMenu, readSettings, readStatus } from '~/server/shop';
import { actionOf } from '~/views/parts/actions';
import {
    LinkValue,
    PhotoValue,
    ShopItemIds,
    TextValue,
    Words,
} from '~/views/parts/block-values';
import { type Fact, FactValues } from '~/views/parts/facts';
import { firstBlock, otherBlocks } from '~/views/parts/page-blocks';
import { quotesOf, type ShownQuote } from '~/views/parts/quotes-of';
import { answerOrNull } from '~/views/parts/shop-answer';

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
    readonly articles: ContentBlock | null;
    readonly catering: ContentBlock | null;
    readonly counter: ContentBlock | null;
    readonly hero: ContentBlock | null;
    readonly quotes: ContentBlock | null;
    readonly selection: ContentBlock | null;
    readonly shop: ContentBlock | null;
    readonly steps: ContentBlock | null;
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
): HomeBlocks {
    const splits = blocks.filter(
        ({ blockType }) => blockType === 'split-content',
    );
    const catering =
        splits.find((block) =>
            goesTo(SplitValues.parse(block).button, cateringPage),
        ) ?? null;
    return {
        articles: firstBlock(blocks, 'latest-articles'),
        catering,
        counter: firstBlock(blocks, 'counter'),
        hero: firstBlock(blocks, 'shop-hero'),
        quotes: firstBlock(blocks, 'slider-quote'),
        selection: firstBlock(blocks, 'product-selection'),
        shop: otherBlocks(splits, [catering])[0] ?? null,
        steps: firstBlock(blocks, 'split-icon'),
    };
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

function reviewsOf(
    counter: ContentBlock | null,
    shown: readonly ShownQuote[],
    photo: PhotoView | null,
): HomeReviews | null {
    const rating = counter === null ? null : googleRating(counter);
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

function titleOf(block: ContentBlock | null): string {
    return block === null ? '' : Titled.parse(block).title;
}

export async function readHomeData({
    blocks,
    title,
}: Pick<OpenPage, 'blocks' | 'title'>): Promise<HomeData | null> {
    const { catering } = await readPageLinks();
    const found = homeBlocks(blocks, catering);
    if (Object.values(found).every((block) => block === null)) {
        return null;
    }
    const [menu, settings, status, articles, quotes] = await Promise.all([
        readMenu().then(answerOrNull),
        readSettings().then(answerOrNull),
        readStatus().then(answerOrNull),
        found.articles === null ? [] : readArticles(),
        found.quotes === null ? [] : quotesOf(found.quotes),
    ]);
    const favourites =
        found.selection === null
            ? []
            : SelectionValues.parse(found.selection).dishes;
    const groups = menu === null ? [] : dishGroups(menu, favourites);
    const shop = found.shop === null ? null : SplitValues.parse(found.shop);
    return {
        articles: { items: articles, title: titleOf(found.articles) },
        catering: found.catering === null ? null : cateringOf(found.catering),
        depositMode: settings?.ordering.depositMode ?? DepositMode.Off,
        groups,
        reviews: reviewsOf(
            found.counter,
            quotes,
            groups[0]?.dishes[0]?.photo ?? null,
        ),
        shop: {
            facts: shop?.facts ?? [],
            photo: shop?.photo ?? null,
            status,
            text: [
                settings === null
                    ? ''
                    : addressSentence(settings.company.address),
                plain(shop?.text ?? null),
            ]
                .filter(Boolean)
                .join(' '),
        },
        steps:
            found.steps === null
                ? { items: [], title: '' }
                : stepsOf(found.steps),
        title: titleOf(found.hero) || title,
    };
}
