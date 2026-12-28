import { dateText, numberText } from '@minomarkt/shared/format';
import type { Dish, DishReview } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Check, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Card } from '~/components/ui/card';
import { cn } from '~/lib/utils';

import { ReviewPlace } from './review-place';
import { STARS } from './review-schema';

interface RatingStarsProps {
    readonly label: string;
    readonly stars: number;
}

interface DishReviewsProps {
    readonly dish: Pick<Dish, 'id' | 'rating'>;
    readonly googleUrl: string;
    readonly privacyUrl: string;
    readonly reviews: readonly DishReview[];
}

export function RatingStars({ label, stars }: RatingStarsProps) {
    return (
        <span
            aria-label={label}
            className="inline-flex shrink-0 items-center gap-0.5 align-middle"
            role="img"
        >
            {STARS.map((star) => (
                <Star
                    className={cn(
                        'size-size-20-22',
                        star <= Math.round(stars)
                            ? 'fill-current text-primary-700'
                            : 'text-primary-300',
                    )}
                    key={star}
                />
            ))}
        </span>
    );
}

export function scoreText(average: number, locale: Locale): string {
    return numberText(
        average,
        { maximumFractionDigits: 1, minimumFractionDigits: 1 },
        locale,
    );
}

function Summary({ average, count }: NonNullable<Dish['rating']>) {
    const t = useTranslations('dish.reviews');
    const score = scoreText(average, useLocale());

    return (
        <p className="mb-space-20-24 flex flex-wrap items-center gap-x-space-12-14 gap-y-1.5 font-bold">
            <span
                aria-hidden
                className="text-40-48 leading-none font-extrabold tracking-[-0.02em]"
            >
                {score}
            </span>
            <RatingStars label={t('average', { score })} stars={average} />
            <span>{t('count', { count })}</span>
        </p>
    );
}

function Review({ review }: { readonly review: DishReview }) {
    const t = useTranslations('dish.reviews');
    const locale = useLocale();

    return (
        <Card className="block rounded-corner-28-32 bg-primary-200 px-5 py-4.5 text-primary-950 ring-0 desktop:px-8 desktop:py-7">
            {review.stars !== null && (
                <RatingStars
                    label={t('starsOf', { stars: String(review.stars) })}
                    stars={review.stars}
                />
            )}
            <p className="mt-space-9-10 mb-space-12-14 text-[17px] leading-[1.3] font-semibold wrap-break-word whitespace-pre-line desktop:text-[22px]">
                <bdi>{review.text}</bdi>
            </p>
            <p className="flex flex-wrap items-center gap-x-space-14-16 gap-y-1 text-15-16">
                <strong className="font-bold">
                    <bdi>{review.name || t('unknownName')}</bdi>
                </strong>
                {review.realBuyer ? (
                    <span className="inline-flex items-center gap-1.5">
                        <Check className="size-size-16-18" />
                        {t('buyer')}
                    </span>
                ) : (
                    <span>{t('unchecked')}</span>
                )}
                <time className="ms-auto" dateTime={review.at}>
                    {dateText(review.at, locale)}
                </time>
            </p>
            {review.answer && (
                <div className="mt-space-14-16 border-t-2 border-primary-300 pt-space-12-14 text-16-17">
                    <p className="font-bold">{t('answer')}</p>
                    <p className="wrap-break-word whitespace-pre-line">
                        <bdi>{review.answer}</bdi>
                    </p>
                </div>
            )}
        </Card>
    );
}

export function DishReviews({
    dish,
    googleUrl,
    privacyUrl,
    reviews,
}: DishReviewsProps) {
    const t = useTranslations('dish.reviews');

    return (
        <section
            aria-labelledby="reviews-title"
            className="grid scroll-mt-4 grid-cols-1 items-start gap-[23px] desktop:grid-cols-[minmax(0,1fr)_minmax(0,620px)] desktop:gap-x-[clamp(40px,7vw,120px)] desktop:gap-y-12 narrow:grid-cols-1"
            id="reviews"
        >
            <div>
                <Enter effect="title">
                    <h2
                        className="mb-4 text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] desktop:mb-6 desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,14vw)]"
                        id="reviews-title"
                    >
                        {t('title')}
                    </h2>
                </Enter>
                {dish.rating && (
                    <Enter effect="rise">
                        <Summary {...dish.rating} />
                    </Enter>
                )}
                {reviews.length === 0 ? (
                    <Enter effect="rise">
                        <p className="mb-space-12-14">{t('none')}</p>
                    </Enter>
                ) : (
                    <ol className="mb-space-12-14 grid gap-space-12-14">
                        {reviews.map((review) => (
                            <li key={review.id}>
                                <Enter effect="card">
                                    <Review review={review} />
                                </Enter>
                            </li>
                        ))}
                    </ol>
                )}
                <Enter effect="rise">
                    <p className="mb-space-12-14 text-15-16">{t('about')}</p>
                </Enter>
                {googleUrl && (
                    <Enter effect="rise">
                        <ArrowLink
                            link={{
                                opensNewTab: true,
                                title: t('google'),
                                url: googleUrl,
                            }}
                        />
                    </Enter>
                )}
            </div>
            <Enter effect="form">
                <ReviewPlace dishId={dish.id} privacyUrl={privacyUrl} />
            </Enter>
        </section>
    );
}
