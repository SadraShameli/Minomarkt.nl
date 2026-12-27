import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type {
    ArticleLeaf,
    FAQPageLeaf,
    ServiceLeaf,
    WebSiteLeaf,
} from 'schema-dts';

import { routes } from '~/lib/routes';
import type { ArticleSummary } from '~/server/content/articles';

import {
    fullAddress,
    LANGUAGE,
    nodeId,
    NodeName,
    otherNames,
    photoAddress,
    pictureNode,
    referTo,
    type ShopFacts,
    withoutEmpty,
} from './shop-facts';
import type { DescribedPage } from './store';

export function websiteNode(facts: ShopFacts): WebSiteLeaf {
    const { icon, siteAddress } = facts;
    return withoutEmpty({
        '@id': nodeId(NodeName.Website, siteAddress),
        '@type': 'WebSite',
        alternateName: otherNames(facts),
        image:
            icon === null
                ? null
                : pictureNode(
                      icon,
                      nodeId(NodeName.WebsiteIcon, siteAddress),
                      facts,
                  ),
        name: SHOP_NAME,
        url: fullAddress(routes.home, facts),
    });
}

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

export function cateringNode(
    facts: ShopFacts,
    { address, description, title }: Omit<DescribedPage, 'photo'>,
): ServiceLeaf {
    return withoutEmpty({
        '@id': nodeId(NodeName.Catering, facts.siteAddress),
        '@type': 'Service',
        areaServed: facts.settings.restaurant.areaServed,
        description,
        name: title,
        provider: referTo(NodeName.Restaurant, facts.siteAddress),
        serviceType: 'Catering',
        url: fullAddress(address, facts),
    });
}

interface AnsweredQuestion {
    readonly answer: string;
    readonly question: string;
}

export function questionsNode(
    questions: readonly AnsweredQuestion[],
): FAQPageLeaf | null {
    return questions.length === 0
        ? null
        : {
              '@type': 'FAQPage',
              mainEntity: questions.map(({ answer, question }) => ({
                  '@type': 'Question',
                  acceptedAnswer: { '@type': 'Answer', text: answer.trim() },
                  name: question,
              })),
          };
}
