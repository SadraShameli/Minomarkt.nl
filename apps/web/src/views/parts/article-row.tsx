import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitWords } from '~/components/motion/split-title';
import { Photo } from '~/components/photo/photo';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import type { ArticleSummary } from '~/server/content/articles';

import { RowWhenNear } from './row-when-near';

const PHOTO_SIZES =
    '(max-width: 29.9375em) calc(85.5vw - 31px), (max-width: 50em) calc(62.5vw - 27px), (max-width: 73.75em) calc(41.7vw - 39px), clamp(96px, 14svh, 164px)';

const ROW =
    '[&_[data-slot=carousel-content]]:-my-2 [&_[data-slot=carousel-content]]:py-2 desktop:[&_[data-slot=carousel-content]]:-ms-2 desktop:[&_[data-slot=carousel-content]]:ps-2';

const CARD =
    'w-[calc((100vw-var(--spacing-gutter))/1.17-14px)] min-[480px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.6-14px)] min-[640px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/2.3-14px)] desktop:w-[calc((100%-24px)/2)] min-[1400px]:w-[calc((100%-48px)/3)] narrow:[@media(max-aspect-ratio:3/4)]:w-[calc((100vw-var(--spacing-gutter))/2.4-24px)]';

const LINK =
    'grid grid-cols-[minmax(0,1fr)] content-start items-center gap-3 text-[18px] leading-[1.18] font-bold text-balance focus-visible:rounded-corner-24-28 desktop:grid-cols-[clamp(96px,min(14svh,12vw),164px)_minmax(0,1fr)] desktop:content-normal desktop:gap-5 desktop:text-[21px] min-[1400px]:grid-cols-[104px_minmax(0,1fr)] min-[1400px]:gap-4 low:grid-cols-[92px_minmax(0,1fr)] low:text-[19px] tablet:grid-cols-[80px_minmax(0,1fr)] tablet:gap-3 tablet:text-[17px] narrow:[@media(max-aspect-ratio:3/4)]:grid-cols-[minmax(0,1fr)] narrow:[@media(max-aspect-ratio:3/4)]:content-start narrow:[@media(max-aspect-ratio:3/4)]:gap-3.5 narrow:[@media(max-aspect-ratio:3/4)]:text-[20px]';

export function ArticleRow({
    articles,
    title,
}: {
    readonly articles: readonly ArticleSummary[];
    readonly title: string;
}) {
    const t = useTranslations('common.views');

    return (
        articles.length > 0 && (
            <RowWhenNear
                buttonsClassName="[--step-disabled:var(--color-white)] low:[&_button]:size-[46px]"
                cardClassName={CARD}
                className={ROW}
                heading={
                    <h2 className="text-[27px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[40px] low:text-[32px]">
                        <SplitWords>{title}</SplitWords>
                    </h2>
                }
                label={title}
                names={{
                    next: t('nextArticles'),
                    previous: t('previousArticles'),
                }}
                trackClassName="gap-3.5 short:mt-5 desktop:gap-6 low:mt-3"
            >
                {articles.map(({ address, id, photo, title: name }) => (
                    <Enter effect={EntranceEffect.Card} key={id}>
                        <Link className={LINK} href={address}>
                            <span className="relative block aspect-square overflow-clip rounded-corner-24-28 bg-primary-200">
                                {photo && (
                                    <Photo
                                        boxShape={1}
                                        photo={photo}
                                        sizes={PHOTO_SIZES}
                                    />
                                )}
                            </span>
                            <span>
                                <span className="link-line">
                                    {unbroken(name)}
                                </span>
                            </span>
                        </Link>
                    </Enter>
                ))}
            </RowWhenNear>
        )
    );
}
