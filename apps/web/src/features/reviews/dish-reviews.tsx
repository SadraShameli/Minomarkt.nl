import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Dish, DishReview } from '@minomarkt/shared/shapes/catalogue';

import { Icon, IconName } from '~/components/icons';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { Card } from '~/components/ui/card';
import { cn } from '~/lib/utils';

import { ReviewPlace } from './review-place';
import { STARS } from './review-schema';

const UNKNOWN_NAME = 'Klant';

const averageFormat = new Intl.NumberFormat('nl-NL', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
});
const dayFormat = new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'long',
    timeZone: SHOP_TIME_ZONE,
});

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
                <Icon
                    className={cn(
                        'size-size-20-22',
                        star <= Math.round(stars)
                            ? 'fill-current text-primary-700'
                            : 'text-primary-300',
                    )}
                    key={star}
                    name={IconName.Star}
                />
            ))}
        </span>
    );
}

export function scoreText(average: number): string {
    return averageFormat.format(average);
}

export function countText(count: number): string {
    return `${count} ${count === 1 ? 'beoordeling' : 'beoordelingen'}`;
}

function Summary({ average, count }: NonNullable<Dish['rating']>) {
    const score = scoreText(average);

    return (
        <p className="mb-space-20-24 flex flex-wrap items-center gap-x-space-12-14 gap-y-1.5 font-bold">
            <span
                aria-hidden
                className="text-40-48 leading-none font-extrabold tracking-[-0.02em]"
            >
                {score}
            </span>
            <RatingStars
                label={`Gemiddeld ${score} van 5 sterren`}
                stars={average}
            />
            <span>{countText(count)}</span>
        </p>
    );
}

function Review({ review }: { readonly review: DishReview }) {
    return (
        <Card className="block rounded-corner-28-32 bg-primary-200 px-5 py-4.5 text-primary-950 ring-0 desktop:px-8 desktop:py-7">
            {review.stars !== null && (
                <RatingStars
                    label={`${review.stars} van 5 sterren`}
                    stars={review.stars}
                />
            )}
            <p className="mt-space-9-10 mb-space-12-14 text-[17px] leading-[1.3] font-semibold wrap-break-word whitespace-pre-line desktop:text-[22px]">
                {review.text}
            </p>
            <p className="flex flex-wrap items-center gap-x-space-14-16 gap-y-1 text-15-16">
                <strong className="font-bold">
                    {review.name || UNKNOWN_NAME}
                </strong>
                {review.realBuyer && (
                    <span className="inline-flex items-center gap-1.5">
                        <Icon
                            className="size-size-16-18"
                            name={IconName.Check}
                        />
                        Geverifieerde koper
                    </span>
                )}
                <time className="ml-auto" dateTime={review.at}>
                    {dayFormat.format(new Date(review.at))}
                </time>
            </p>
            {review.answer && (
                <div className="mt-space-14-16 border-t-2 border-primary-300 pt-space-12-14 text-16-17">
                    <p className="font-bold">Ons antwoord</p>
                    <p className="wrap-break-word whitespace-pre-line">
                        {review.answer}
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
                        Beoordelingen
                    </h2>
                </Enter>
                {dish.rating && (
                    <Enter effect="rise">
                        <Summary {...dish.rating} />
                    </Enter>
                )}
                {reviews.length === 0 ? (
                    <Enter effect="rise">
                        <p className="mb-space-12-14">
                            Nog geen beoordelingen. Schrijf de eerste.
                        </p>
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
                    <p className="mb-space-12-14 text-15-16">
                        Iedereen kan een beoordeling schrijven. We lezen elke
                        beoordeling voordat deze online komt. Staat er
                        ‘Geverifieerde koper’ bij, dan hebben we aan de
                        bestelling gezien dat de schrijver dit gerecht heeft
                        gekocht. Bij andere beoordelingen is dat niet
                        gecontroleerd. De score is het gemiddelde van alle
                        goedgekeurde beoordelingen met sterren.
                    </p>
                </Enter>
                {googleUrl && (
                    <Enter effect="rise">
                        <ArrowLink
                            link={{
                                opensNewTab: true,
                                title: 'Beoordeel ons op Google',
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
