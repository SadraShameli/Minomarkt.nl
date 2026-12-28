import { dayOf } from '@minomarkt/shared/dates';
import type { DishReview, Rating } from '@minomarkt/shared/shapes/catalogue';
import type { AggregateRating, Review } from 'schema-dts';

const MOST_REVIEWS = 5;
const SCALE = { bestRating: '5', worstRating: '1' } as const;

export function reviewNodes(reviews: readonly DishReview[]): Review[] {
    return reviews
        .toSorted((one, other) => Date.parse(other.at) - Date.parse(one.at))
        .slice(0, MOST_REVIEWS)
        .flatMap(({ at, name, stars, text }): Review[] =>
            stars === null || name === null
                ? []
                : [
                      {
                          '@type': 'Review',
                          author: { '@type': 'Person', name },
                          datePublished: dayOf(new Date(at)),
                          reviewBody: text,
                          reviewRating: {
                              '@type': 'Rating',
                              ratingValue: stars,
                              ...SCALE,
                          },
                      },
                  ],
        );
}

export function ratingNode(
    rating: Rating | null,
    reviews: readonly DishReview[],
): AggregateRating | null {
    return rating === null || reviews.length === 0
        ? null
        : {
              '@type': 'AggregateRating',
              ratingCount: rating.count,
              ratingValue: rating.average.toFixed(1),
              reviewCount: rating.count,
              ...SCALE,
          };
}
