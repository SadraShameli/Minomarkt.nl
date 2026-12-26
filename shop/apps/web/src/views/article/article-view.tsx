import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { SplitTitle } from '~/components/motion/split-title';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import {
    BreadcrumbKind,
    breadcrumbOf,
    type Crumb,
} from '~/features/findability';
import { dateText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import {
    type ArticleView as Article,
    readArticles,
    readPageById,
    readPageLinks,
    readRedirects,
} from '~/server/content';
import { readMenu, readSettings } from '~/server/shop';

import { ArticleCards } from '../parts/article-card';
import { changedOn, readingTime } from '../parts/article-facts';
import { readCards } from '../parts/read-cards';
import { ReadingLine } from '../parts/reading-line';
import type { SearchParams } from '../types';
import { articleDishes } from './article-dishes';
import {
    type ArticleInvitation,
    cateringInvitation,
    orderInvitation,
} from './article-invitation';
import { ArticleOrder } from './article-order';
import { ArticleText } from './article-text';
import { relatedArticles } from './related-articles';

const PHOTO_SIZES = '(max-width: 50em) calc(100vw - 40px), min(47vw, 640px)';

const OPENING =
    'max-desktop:[@media(min-height:720px)]:max-h-[calc(100svh-178px)] tablet:[&_[data-slot=opening-photo]]:w-[min(100svh-260px,38vw)]';

const RELATED_TITLE =
    'mb-5 text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance large-text:text-[min(32px,14vw)] desktop:mb-10 desktop:text-[clamp(40px,5vw,72px)]';

const RELATED_LIST = 'desktop:max-xl:[&_article:nth-child(3)]:hidden';

const ORDER_PAGE: Crumb = { address: '/producten/', name: 'Eten bestellen' };

function crumbFrom(
    page: { readonly address: string | null; readonly name: string } | null,
): Crumb | null {
    return page?.address ? { address: page.address, name: page.name } : null;
}

async function readTrail({ address, title }: Article) {
    const { articles, order } = await readPageLinks();
    const { links } = breadcrumbOf(
        {
            articlesPage: crumbFrom(articles),
            current: { address, name: title },
            kind: BreadcrumbKind.Article,
        },
        crumbFrom(order) ?? ORDER_PAGE,
    );
    return links.map((link) => ({
        title: link.name,
        url: link.address ?? undefined,
    }));
}

async function readInvitation(
    { id }: Article,
    settings: SiteSettings,
): Promise<ArticleInvitation> {
    const { catering, order } = await readPageLinks();
    const page = catering === null ? null : await readPageById(catering.id);
    return (
        cateringInvitation(id, page?.needsPassword === false ? page : null) ??
        orderInvitation(
            order?.address ?? ORDER_PAGE.address,
            settings.company.address,
        )
    );
}

async function ArticleEnd({ article }: { readonly article: Article }) {
    const [menu, settings, redirects] = await Promise.all([
        readMenu(),
        readSettings(),
        readRedirects(),
    ]);
    if (isProblem(settings)) {
        return null;
    }
    const invitation = await readInvitation(article, settings);
    return (
        <ArticleOrder
            depositMode={settings.ordering.depositMode}
            dishes={
                invitation.isOrder && !isProblem(menu)
                    ? articleDishes(article.text, menu, redirects)
                    : []
            }
            invitation={invitation}
        />
    );
}

function ArticleFacts({ article }: { readonly article: Article }) {
    const { date, text } = article;
    const changed = changedOn(article);

    return (
        <p className="text-[15px] font-semibold desktop:text-[18px]">
            <Parts
                parts={[
                    <time dateTime={date} key="date">
                        {unbroken(dateText(date))}
                    </time>,
                    changed !== null && (
                        <span key="changed">
                            Bijgewerkt op{' '}
                            <time dateTime={changed}>
                                {unbroken(dateText(changed))}
                            </time>
                        </span>
                    ),
                    readingTime(text),
                ].filter((part) => part !== false)}
            />
        </p>
    );
}

export async function ArticleView({
    article,
    searchParams,
}: {
    readonly article: Article;
    readonly searchParams: SearchParams;
}) {
    const { photo, title } = article;
    const [menu, trail, related] = await Promise.all([
        readMenu(),
        readTrail(article),
        readArticles().then((articles) =>
            readCards(relatedArticles(article, articles)),
        ),
    ]);

    return (
        <>
            <article>
                <Panels>
                    <PageOpening
                        className={OPENING}
                        introduction={[
                            <ArticleFacts article={article} key="facts" />,
                        ]}
                        layout={OpeningLayout.Framed}
                        photo={
                            photo && (
                                <Photo
                                    boxShape={1}
                                    isFirst
                                    photo={{
                                        ...photo,
                                        alternativeText:
                                            photo.alternativeText || title,
                                    }}
                                    sizes={PHOTO_SIZES}
                                />
                            )
                        }
                        title={title}
                        tone={PanelTone.Dark}
                        trail={trail}
                    />
                    <ArticleText
                        dishes={isProblem(menu) ? [] : menu.dishes}
                        page={{ ...article, blocks: [] }}
                        searchParams={searchParams}
                    />
                    <ArticleEnd article={article} />
                    {related.length > 0 && (
                        <Panel>
                            <SplitTitle className={RELATED_TITLE}>
                                Meer uit de kennisbank
                            </SplitTitle>
                            <div className={RELATED_LIST}>
                                <ArticleCards articles={related} />
                            </div>
                        </Panel>
                    )}
                </Panels>
            </article>
            <ReadingLine clearsAfterText />
        </>
    );
}
