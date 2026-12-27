import type { AboutPageLeaf, ContactPageLeaf } from 'schema-dts';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { nodeId, NodeName, referTo } from './ids';
import { fullAddress, pictureNode, type ShopFacts } from './shop-facts';
import { withoutEmpty } from './without-empty';

interface InformationPage {
    readonly address: string;
    readonly changedAt: string;
    readonly description: string;
    readonly headline: string;
    readonly madeAt: string | null;
    readonly name: string;
    readonly photo: PhotoView | null;
}

function informationOf(page: InformationPage, facts: ShopFacts) {
    const { changedAt, description, headline, madeAt, name, photo } = page;
    const { siteAddress } = facts;
    const url = fullAddress(page.address, facts);
    return {
        '@id': `${url}#schema-webpage`,
        dateModified: changedAt,
        datePublished: madeAt,
        description,
        headline,
        image:
            photo === null
                ? null
                : pictureNode(photo, `${url}#schema-article-image`, facts),
        isPartOf: nodeId(NodeName.Website, siteAddress),
        name,
        publisher: referTo(NodeName.Organization, siteAddress),
        thumbnailUrl: photo === null ? null : fullAddress(photo.address, facts),
        url,
    };
}

export function aboutPageNode(
    page: InformationPage,
    facts: ShopFacts,
): AboutPageLeaf {
    return withoutEmpty({
        '@type': 'AboutPage',
        ...informationOf(page, facts),
    });
}

export function contactPageNode(
    page: InformationPage,
    facts: ShopFacts,
): ContactPageLeaf {
    return withoutEmpty({
        '@type': 'ContactPage',
        ...informationOf(page, facts),
    });
}
