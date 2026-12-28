import { dateText } from '@minomarkt/shared/format';
import { useLocale, useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { MotionStyle } from '~/components/motion/timing';
import { Parts } from '~/components/page/parts';
import { measureTitle } from '~/components/page/title-measure';
import { Photo } from '~/components/photo/photo';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { ArticleSummary } from '~/server/content/articles';

export interface ArticleCardFacts extends Pick<
    ArticleSummary,
    'address' | 'date' | 'id' | 'photo' | 'summary' | 'title'
> {
    readonly readingMinutes: number;
}

const ArticleCardLook = {
    Alone: 'alone',
    Large: 'large',
    Usual: 'usual',
} as const;

export type ArticleCardLook =
    (typeof ArticleCardLook)[keyof typeof ArticleCardLook];

interface CardParts {
    readonly card: string;
    readonly date: string;
    readonly link: string;
    readonly photo: string;
    readonly summary: string;
    readonly title: string;
}

const USUAL: CardParts = {
    card: 'grid grid-cols-[var(--card-photo)_minmax(0,1fr)] content-center items-center gap-x-3.5 gap-y-1 [--card-photo:var(--spacing-size-96-112)] [--fit-room:calc(100cqi-var(--card-photo)-20px)] max-[379px]:[--card-photo:80px] max-[349px]:[--card-photo:64px] desktop:flex desktop:flex-col desktop:items-stretch desktop:gap-2.5 desktop:[--fit-room:100cqi]',
    date: 'self-end text-[14px] desktop:self-auto',
    link: 'after:rounded-[21px] desktop:after:-bottom-1.5 desktop:after:rounded-t-[32px] desktop:after:rounded-b-[12px]',
    photo: 'row-span-2 aspect-square rounded-[21px] desktop:mb-2 desktop:aspect-4/3 desktop:rounded-[32px]',
    summary: 'max-desktop:hidden',
    title: 'self-start leading-[1.15] tracking-[-0.01em] [--fit-size:17px] desktop:self-auto desktop:leading-[1.08] desktop:tracking-[-0.02em] desktop:[--fit-size:clamp(22px,1.9vw,27px)]',
};

const ALONE: CardParts = {
    card: cn(
        USUAL.card,
        'desktop:max-xl:col-span-full desktop:max-xl:grid desktop:max-xl:grid-cols-2 desktop:max-xl:grid-rows-[1fr_auto_auto_auto_1fr] desktop:max-xl:gap-x-5 desktop:max-xl:[--fit-room:calc((100cqi-20px)/2)]',
    ),
    date: cn(USUAL.date, 'desktop:max-xl:row-start-2'),
    link: cn(
        USUAL.link,
        'desktop:max-xl:after:bottom-0 desktop:max-xl:after:rounded-[32px]',
    ),
    photo: cn(USUAL.photo, 'desktop:max-xl:row-span-full desktop:max-xl:m-0'),
    summary: cn(USUAL.summary, 'desktop:max-xl:row-start-4'),
    title: cn(USUAL.title, 'desktop:max-xl:row-start-3'),
};

const LARGE: CardParts = {
    card: 'flex flex-col gap-2 rounded-[28px] bg-primary-200 pb-space-20-24 [--fit-room:calc(100cqi-36px)] desktop:col-span-2 desktop:grid desktop:grid-cols-[minmax(0,0.44fr)_minmax(0,0.56fr)] desktop:grid-rows-[1fr_auto_auto_auto_1fr] desktop:gap-x-10 desktop:gap-y-3 desktop:rounded-[44px] desktop:pe-10 desktop:pb-0 desktop:[--fit-room:calc((100cqi-40px)*0.56)]',
    date: 'mx-[18px] text-[14px] desktop:row-start-2 desktop:mx-0',
    link: 'after:rounded-[28px] desktop:after:rounded-[44px]',
    photo: 'mb-space-9-10 aspect-square rounded-t-[28px] desktop:row-span-full desktop:m-0 desktop:aspect-auto desktop:h-full desktop:min-h-[400px] desktop:rounded-s-[44px] desktop:rounded-se-none',
    summary: 'mx-[18px] desktop:row-start-4 desktop:mx-0 desktop:text-[19px]',
    title: 'mx-[18px] leading-[1.08] tracking-[-0.01em] [--fit-size:23px] desktop:row-start-3 desktop:mx-0 desktop:leading-[1.02] desktop:tracking-[-0.02em] desktop:[--fit-size:clamp(28px,2.7vw,40px)]',
};

const LOOKS: Readonly<Record<ArticleCardLook, CardParts>> = {
    [ArticleCardLook.Alone]: ALONE,
    [ArticleCardLook.Large]: LARGE,
    [ArticleCardLook.Usual]: USUAL,
};

const PHOTO_SIZES =
    '(max-width: 50em) 96px, (max-width: 73.75em) calc(50vw - 46px), min(33.4vw - 39px, 437px)';
const LARGE_PHOTO_SIZES =
    '(max-width: 50em) calc(100vw - 40px), (max-width: 73.75em) max(50vw - 76px, 400px), max(min(31.3vw - 41px, 409px), min(27.5vw + 130px, 526px))';

const LINK =
    "focus-visible:outline-0 after:absolute after:inset-0 after:content-[''] focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-(--focus-ring)";

function ArticleCard({
    article: { address, date, photo, readingMinutes, summary, title },
    look = ArticleCardLook.Usual,
}: {
    readonly article: ArticleCardFacts;
    readonly look?: ArticleCardLook;
}) {
    const locale = useLocale();
    const t = useTranslations('pages.article');
    const parts = LOOKS[look];
    const isLarge = look === ArticleCardLook.Large;
    const letters: MotionStyle = {
        '--longest-word': String(measureTitle(title).longestLine),
    };

    return (
        <Enter
            className={cn('@container relative', parts.card)}
            effect={EntranceEffect.Card}
            render={<article />}
        >
            <div
                className={cn(
                    'relative overflow-clip bg-primary-100',
                    parts.photo,
                )}
            >
                {photo && (
                    <Photo
                        boxShape={1}
                        isFirst={isLarge}
                        photo={{
                            ...photo,
                            alternativeText: photo.alternativeText || title,
                        }}
                        sizes={isLarge ? LARGE_PHOTO_SIZES : PHOTO_SIZES}
                    />
                )}
            </div>
            <p
                className={cn(
                    'font-semibold text-primary-800 desktop:text-[16px]',
                    parts.date,
                )}
            >
                <Parts
                    parts={[
                        <time dateTime={date} key="date">
                            {unbroken(dateText(date, locale))}
                        </time>,
                        t('minutes', { minutes: readingMinutes }),
                    ]}
                />
            </p>
            <h3
                className={cn('fit-words font-extrabold', parts.title)}
                style={letters}
            >
                <Link className={cn(LINK, parts.link)} href={address}>
                    <span className="link-line">{unbroken(title)}</span>
                </Link>
            </h3>
            {summary && <p className={parts.summary}>{unbroken(summary)}</p>}
        </Enter>
    );
}

function lookOf(
    place: number,
    count: number,
    isFirstLarge: boolean,
): ArticleCardLook {
    if (isFirstLarge && place === 0) {
        return ArticleCardLook.Large;
    }
    const cells = isFirstLarge ? count + 1 : count;
    return place === count - 1 && cells % 2 === 1
        ? ArticleCardLook.Alone
        : ArticleCardLook.Usual;
}

export function ArticleCards({
    articles,
    isFirstLarge = false,
}: {
    readonly articles: readonly ArticleCardFacts[];
    readonly isFirstLarge?: boolean | undefined;
}) {
    return (
        <div className="@container grid grid-cols-[minmax(0,1fr)] gap-4 desktop:grid-cols-2 desktop:gap-x-5 desktop:gap-y-11 xl:grid-cols-3 xl:gap-x-space-20-24 xl:gap-y-space-46-56">
            {articles.map((article, place) => (
                <ArticleCard
                    article={article}
                    key={article.id}
                    look={lookOf(place, articles.length, isFirstLarge)}
                />
            ))}
        </div>
    );
}
