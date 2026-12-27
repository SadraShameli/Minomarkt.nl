import type { ArticleLeaf } from 'schema-dts';

import type { ArticleSummary } from '~/server/content';

import { NodeName, referTo } from './ids';
import {
    fullAddress,
    LANGUAGE,
    photoAddress,
    type ShopFacts,
} from './shop-facts';
import { withoutEmpty } from './without-empty';

export function articleNode(
    article: Omit<ArticleSummary, 'id' | 'topic'>,
    site: Pick<ShopFacts, 'siteAddress'>,
): ArticleLeaf {
    const { address, date, photo, summary, title, updatedAt } = article;
    const url = fullAddress(address, site);
    const organization = referTo(NodeName.Organization, site.siteAddress);
    return withoutEmpty({
        '@id': `${url}#article`,
        '@type': 'Article',
        author: organization,
        dateModified: updatedAt,
        datePublished: date,
        description: summary,
        headline: title,
        image: photoAddress(photo, site),
        inLanguage: LANGUAGE,
        mainEntityOfPage: url,
        publisher: organization,
    });
}
