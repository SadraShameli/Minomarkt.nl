import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { Feed, type Item } from 'feed';
import { connection } from 'next/server';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import { environment } from '~/environment';
import { isPrivateAddress } from '~/features/measuring';
import { routes } from '~/lib/routes';
import { type ArticleSummary, readArticles } from '~/server/content/articles';
import { readSite } from '~/server/content/site';

const MOST_ARTICLES = 50;
const NOT_IN_XML =
    /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

const PHOTO_TYPES: Readonly<Record<string, string>> = {
    avif: 'image/avif',
    gif: 'image/gif',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    svg: 'image/svg+xml',
    webp: 'image/webp',
};

function fullAddress(address: string): string {
    return new URL(address, environment.SITE_ADDRESS).href;
}

function forXml(text: string): string {
    return text.replaceAll(NOT_IN_XML, '').replaceAll(']]>', ']] >');
}

function enclosureOf(photo: PhotoView | null): Pick<Item, 'enclosure'> {
    const ending = photo?.address.split('.').at(-1)?.toLowerCase() ?? '';
    const type = PHOTO_TYPES[ending];
    return photo === null || type === undefined
        ? {}
        : {
              enclosure: {
                  length: 0,
                  type,
                  url: fullAddress(photo.address),
              },
          };
}

function itemOf({
    address,
    date,
    photo,
    summary,
    title,
}: ArticleSummary): Item {
    return {
        author: [{ name: SHOP_NAME }],
        date: new Date(date),
        description: forXml(summary),
        link: fullAddress(address),
        title: forXml(title),
        ...enclosureOf(photo),
    };
}

function lastChange(articles: readonly ArticleSummary[]): Date | undefined {
    return articles
        .map(({ updatedAt }) => new Date(updatedAt))
        .reduce<Date | undefined>(
            (last, moment) => (last && last > moment ? last : moment),
            undefined,
        );
}

export async function GET(): Promise<Response> {
    await connection();
    const [all, { icon }] = await Promise.all([readArticles(), readSite()]);
    const articles = all
        .filter(({ address }) => !isPrivateAddress(address))
        .slice(0, MOST_ARTICLES);
    const updated = lastChange(articles);
    const feed = new Feed({
        description: `Artikelen van ${SHOP_NAME}`,
        feed: fullAddress(routes.feed),
        generator: false,
        ...(icon && { image: fullAddress(icon.address) }),
        language: 'nl-NL',
        link: fullAddress(routes.home),
        title: SHOP_NAME,
        ...(updated && { updated }),
    });
    for (const article of articles) {
        feed.addItem(itemOf(article));
    }
    return new Response(feed.rss2(), {
        headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
    });
}
