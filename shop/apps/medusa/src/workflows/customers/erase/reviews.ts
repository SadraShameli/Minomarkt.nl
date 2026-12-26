import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ReviewState } from '@minomarkt/shared/values/people';

import { REVIEWS_MODULE } from '../../../modules/reviews/index.ts';
import type { ReviewsService } from '../../../modules/reviews/service.ts';
import { readSubjects, sendDishChanged } from '../../catalogue/subjects.ts';
import { keysOf } from './people.ts';
import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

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
    export: async (scope, person) => {
        const found = await findReviews(scope, person);
        const dishes = await scope
            .resolve(Modules.PRODUCT)
            .listProducts(
                { id: found.map(({ dish_id }) => dish_id) },
                { select: ['id', 'title'], take: null },
            );
        const titles = new Map(dishes.map(({ id, title }) => [id, title]));
        return part(
            'Beoordelingen',
            found.map((review) => ({
                lines: lines({
                    Geschreven: momentText(review.received_at),
                    Naam: review.name,
                    Sterren: review.stars,
                    Tekst: review.text,
                    Stand: review.state,
                    Antwoord: review.answer,
                    'Beantwoord op': momentText(review.answered_at),
                }),
                title: titles.get(review.dish_id) ?? 'Een gerecht van eerder',
            })),
        );
    },
    name: PersonSourceName.Reviews,
    tables: ['review'],
};
