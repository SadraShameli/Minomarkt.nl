import type { MedusaContainer } from '@medusajs/framework/types';
import { ReviewState } from '@minomarkt/shared/values/people';

import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { readSubjects, sendDishChanged } from '~/workflows/catalogue/subjects';
import { dishNamesInLanguage } from '~/workflows/customers/read/dish-names';

import { keysOf } from './people';
import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

function findReviews(scope: MedusaContainer, person: PersonData) {
    return scope.resolve<ReviewsService>(REVIEWS_MODULE).listReviews(
        {
            $or: [
                { customer_id: [...person.customerIds] },
                { email_key: keysOf(person).emailKeys },
            ],
        },
        { order: { received_at: 'DESC' }, take: null },
    );
}

export const reviews: PersonSource = {
    erase: async (scope, person) => {
        const found = await findReviews(scope, person);
        if (found.length === 0) {
            return done(0);
        }
        await scope.resolve<ReviewsService>(REVIEWS_MODULE).updateReviews({
            data: {
                answer: null,
                customer_id: null,
                email_key: null,
                name: null,
                state: ReviewState.Refused,
                text: null,
            },
            selector: { id: found.map(({ id }) => id) },
        });
        const dishIds = [...new Set(found.map(({ dish_id }) => dish_id))];
        await sendDishChanged(scope, await readSubjects(scope, dishIds));
        return done(found.length);
    },
    export: async (scope, person, words) => {
        const { t } = words;
        const found = await findReviews(scope, person);
        const titles = await dishNamesInLanguage(
            scope,
            words.locale,
            found.map(({ dish_id }) => dish_id),
        );
        return part(
            t('file.titles.reviews'),
            found.map((review) => ({
                lines: lines(words, {
                    written: momentText(words, review.received_at),
                    name: review.name,
                    stars: review.stars,
                    text: review.text,
                    state: t(`file.reviewStates.${review.state}`),
                    answer: review.answer,
                    answeredOn: momentText(words, review.answered_at),
                }),
                title: titles.get(review.dish_id) ?? t('file.titles.oldDish'),
            })),
        );
    },
    name: PersonSourceName.Reviews,
    tables: ['review'],
};
