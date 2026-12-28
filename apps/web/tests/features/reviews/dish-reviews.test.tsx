import type { DishReview } from '@minomarkt/shared/shapes/catalogue';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { DishReviews } from '~/features/reviews/dish-reviews';

vi.mock('~/features/reviews/review-place', () => ({
    ReviewPlace: () => null,
}));

const REVIEW: DishReview = {
    answer: null,
    at: '2026-09-26T10:00:00.000Z',
    id: 'review-1',
    name: 'Verzonnen Gast',
    realBuyer: true,
    stars: 5,
    text: 'Lekker!',
};

it('says of every review whether the purchase was seen', () => {
    render(
        withMessages(
            'nl',
            <DishReviews
                dish={{ id: 'dish-1', rating: null }}
                googleUrl=""
                privacyUrl="/privacybeleid/"
                reviews={[
                    REVIEW,
                    { ...REVIEW, id: 'review-2', realBuyer: false },
                ]}
            />,
        ),
    );
    const [bought, unchecked] = screen
        .getAllByRole('listitem')
        .map((review) => review.textContent);
    expect(bought).toContain('Geverifieerde koper');
    expect(bought).not.toContain('Aankoop niet gecontroleerd');
    expect(unchecked).toContain('Aankoop niet gecontroleerd');
    expect(unchecked).not.toContain('Geverifieerde koper');
});
