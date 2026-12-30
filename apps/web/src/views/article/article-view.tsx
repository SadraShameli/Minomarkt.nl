import { dateText } from '@minomarkt/shared/format';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { OffersStrip, StripLook } from '~/features/offers';
import { unbroken } from '~/lib/unbroken';
import type { ArticleView as Article } from '~/server/content/article';
import { readArticles } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { type OpenPage, readPageById } from '~/server/content/pages';
import { readMenu, readSettings } from '~/server/shop';
import { ArticleCards } from '~/views/parts/article-card';
import {
    cardsOf,
    changedOn,
    readingMinutes,
} from '~/views/parts/article-facts';
import { PanelTitle } from '~/views/parts/panel-title';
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

const RELATED_LIST = 'desktop:max-xl:[&_article:nth-child(3)]:hidden';

async function readCateringPage(): Promise<OpenPage | null> {
    const { catering } = await readPageLinks();
    const page = catering === null ? null : await readPageById(catering.id);
    return page?.needsPassword === false ? page : null;
}

async function ArticleEnd({ article }: { readonly article: Article }) {
    const [menu, settings, links, catering, t] = await Promise.all([
        readMenu(),
        readSettings(),
        readPageLinks(),
        readCateringPage(),
        getTranslations('pages'),
    ]);
    if (isProblem(settings)) {
        return null;
    }
    const invitation: ArticleInvitation =
        cateringInvitation(article.id, catering, t) ??
        orderInvitation(
            links.order?.address ?? USUAL_ADDRESSES.order,
            settings.company.address,
            t,
        );
    return (
        <ArticleOrder
            depositMode={settings.ordering.depositMode}
            dishes={
                invitation.isOrder && !isProblem(menu)
                    ? articleDishes(article.text, menu)
                    : []
            }
            invitation={invitation}
        />
    );
}

function ArticleFacts({ article }: { readonly article: Article }) {
    const locale = useLocale();
    const t = useTranslations('pages.article');
    const articles = useTranslations('articles');
    const { date, wordCount } = article;
    const changed = changedOn(article);

    return (
        <p className="text-[15px] font-semibold desktop:text-[18px]">
            <Parts
                parts={[
                    <time dateTime={date} key="date">
                        {unbroken(dateText(date, locale))}
                    </time>,
                    changed !== null && (
                        <span key="changed">
                            {t.rich('changed', {
                                date: unbroken(dateText(changed, locale)),
                                time: (words) => (
                                    <time dateTime={changed}>{words}</time>
                                ),
                            })}
                        </span>
                    ),
                    articles('minutes', { minutes: readingMinutes(wordCount) }),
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
    const [menu, breadcrumb, related, t] = await Promise.all([
        readMenu(),
        readArticleBreadcrumb(article),
        readArticles().then((articles) =>
            cardsOf(relatedArticles(article, articles)),
        ),
        getTranslations('pages.article'),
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
                    <OffersStrip look={StripLook.Table} />
                    {related.length > 0 && (
                        <Panel>
                            <PanelTitle className="mb-5 desktop:mb-10">
                                {t('more')}
                            </PanelTitle>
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
