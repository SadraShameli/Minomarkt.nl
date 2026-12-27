import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import * as z from 'zod';

import type { OpenPage } from '~/server/content';

import { anchorsOf } from '~/views/anchors';
import { RecordValue } from '~/views/parts/block-values';

const FORM = 'form';

const Amounts = z.object({ amountsArticle: RecordValue.nullish() });

export interface ArticleInvitation {
    readonly action: { readonly title: string; readonly url: string };
    readonly isOrder: boolean;
    readonly text: string;
    readonly title: string;
}

type CateringPage = Pick<OpenPage, 'address' | 'blocks' | 'text'>;

export function cateringInvitation(
    articleId: string,
    page: CateringPage | null,
): ArticleInvitation | null {
    const form = page?.blocks.find(({ blockType }) => blockType === FORM);
    if (
        !page ||
        !form ||
        Amounts.safeParse(form).data?.amountsArticle?.id !== articleId
    ) {
        return null;
    }
    const anchor = anchorsOf(page).get(form.id);
    return {
        action: {
            title: 'Catering aanvragen',
            url:
                anchor === undefined
                    ? page.address
                    : `${page.address}#${anchor}`,
        },
        isOrder: false,
        text: 'Vertel ons de datum, het aantal personen en je wensen. We nemen contact met je op over het menu, de prijs en het afhalen.',
        title: 'Eten voor een groep?',
    };
}

export function orderInvitation(
    orderAddress: string,
    { city, locality }: Pick<CompanyForSite['address'], 'city' | 'locality'>,
): ArticleInvitation {
    const place = locality === '' ? city : `${locality}, ${city}`;
    return {
        action: { title: 'Bestel online', url: orderAddress },
        isOrder: true,
        text: `Bestel online bij ${SHOP_NAME} en haal je eten warm op in ${place}.`,
        title: 'Zin gekregen?',
    };
}
