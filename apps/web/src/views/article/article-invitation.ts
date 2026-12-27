import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import * as z from 'zod';

import { PageAnchor } from '~/content/utilities/page-anchors';
import { PageBlock } from '~/content/utilities/screen-blocks';
import type { OpenPage } from '~/server/content/pages';
import { RecordValue } from '~/views/parts/block-values';
import { firstBlock } from '~/views/parts/page-blocks';

const Amounts = z.object({
    amounts: z.object({ article: RecordValue.nullish() }),
});

export interface ArticleInvitation {
    readonly action: { readonly title: string; readonly url: string };
    readonly isOrder: boolean;
    readonly text: string;
    readonly title: string;
}

type CateringPage = Pick<OpenPage, 'address' | 'blocks'>;

export function cateringInvitation(
    articleId: string,
    page: CateringPage | null,
): ArticleInvitation | null {
    const block = page && firstBlock(page.blocks, PageBlock.Catering);
    if (
        !page ||
        Amounts.safeParse(block).data?.amounts.article?.id !== articleId
    ) {
        return null;
    }
    return {
        action: {
            title: 'Catering aanvragen',
            url: `${page.address}#${PageAnchor.CateringForm}`,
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
