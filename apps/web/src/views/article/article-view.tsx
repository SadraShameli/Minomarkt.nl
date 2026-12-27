import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SearchParams } from 'nuqs/server';

import { USUAL_ADDRESSES } from '~/components/frame/page-addresses';
import { SplitTitle } from '~/components/motion/split-title';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { dateText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import {
    type ArticleView as Article,
    type OpenPage,
    readArticles,
    readPageById,
    readPageLinks,
    readRedirects,
} from '~/server/content';
import { readMenu, readSettings } from '~/server/shop';
import { ArticleCards } from '~/views/parts/article-card';
import { cardsOf } from '~/views/parts/article-cards';
import { changedOn, readingTime } from '~/views/parts/article-facts';
import { readArticleBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { ReadingLine } from '~/views/parts/reading-line';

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

async function readCateringPage(): Promise<OpenPage | null> {
    const { catering } = await readPageLinks();
    const page = catering === null ? null : await readPageById(catering.id);
    return page?.needsPassword === false ? page : null;
}

async function ArticleEnd({ article }: { readonly article: Article }) {
    const [menu, settings, redirects, links, catering] = await Promise.all([
        readMenu(),
        readSettings(),
        readRedirects(),
        readPageLinks(),
        readCateringPage(),
    ]);
    if (isProblem(settings)) {
        return null;
    }
    const invitation: ArticleInvitation =
        cateringInvitation(article.id, catering) ??
        orderInvitation(
            links.order?.address ?? USUAL_ADDRESSES.order,
            settings.company.address,
        );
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
    const { date, wordCount } = article;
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
                    readingTime(wordCount),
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
    readonly searchParams: Promise<SearchParams>;
}) {
    const { photo, title } = article;
    const [menu, breadcrumb, related] = await Promise.all([
        readMenu(),
        readArticleBreadcrumb(article),
        readArticles().then((articles) =>
            cardsOf(relatedArticles(article, articles)),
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
                        trail={trailOf(breadcrumb)}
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
