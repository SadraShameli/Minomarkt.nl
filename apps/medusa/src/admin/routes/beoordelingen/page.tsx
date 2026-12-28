import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Star } from '@medusajs/icons';
import { Container, Heading, Tabs, Text } from '@medusajs/ui';
import { ReviewState } from '@minomarkt/shared/values/people';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { Line } from '~/admin/components/customers/block';
import { Choice } from '~/admin/components/filters';
import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { Pages } from '~/admin/components/pages';
import { useQuestion } from '~/admin/components/reports/use-question';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';

import { FoundReviews, REVIEWS, REVIEWS_KEY } from './parts/read';
import { Review } from './parts/review';

const PER_PAGE = 20;
const STARS = ['5', '4', '3', '2', '1'] as const;
const TABS = [
    ReviewState.Waiting,
    ReviewState.Approved,
    ReviewState.Refused,
] as const;

export default function ReviewsPage() {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const { change, valueOf } = useQuestion();
    const state =
        TABS.find((one) => one === valueOf('state')) ?? ReviewState.Waiting;
    const page = Math.max(1, Math.trunc(Number(valueOf('page')) || 1));
    const dish = valueOf('dish');
    const stars = valueOf('stars');
    const question = new URLSearchParams({
        page: String(page),
        state,
        ...(dish !== '' && { dish }),
        ...(stars !== '' && { stars }),
    });
    const query = useQuery({
        queryFn: (context) =>
            readFromShop(
                `${REVIEWS}?${question}`,
                FoundReviews,
                repeatOf(context),
            ),
        queryKey: [...REVIEWS_KEY, question.toString()],
        ...ASKS_AGAIN,
        ...LIVE_QUERY,
    });
    const { data } = query;

    const refresh = (): Promise<unknown> =>
        client.invalidateQueries({ queryKey: REVIEWS_KEY });

    const isNothingYet =
        data !== undefined &&
        Object.values(data.numbers).every((number) => number === 0);
    const isFiltered = dish !== '' || stars !== '';
    const emptyText = t(
        isNothingYet
            ? 'reviews.nothingYet'
            : isFiltered || state !== ReviewState.Waiting
              ? 'reviews.none'
              : 'reviews.nothingWaiting',
    );

    return (
        <Container className="divide-y p-0">
            <div className="flex flex-col gap-y-1 px-6 py-4">
                <Heading>{t('reviews.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('reviews.rule')}
                </Text>
            </div>
            <Tabs
                onValueChange={(next) => change({ page: null, state: next })}
                value={state}
            >
                <Tabs.List className="flex-wrap px-6 py-4">
                    {TABS.map((one) => (
                        <Tabs.Trigger
                            aria-controls={undefined}
                            key={one}
                            value={one}
                        >
                            {t(`reviews.states.${one}`)}
                            {data && ` (${data.numbers[one]})`}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
            </Tabs>
            <div className="flex flex-wrap gap-2 px-6 py-4">
                <Choice
                    all={t('reviews.allDishes')}
                    choices={(data?.dishes ?? []).map(({ id, name }) => [
                        id,
                        name,
                    ])}
                    hidesLabel
                    label={t('reviews.allDishes')}
                    onChange={(next) => change({ dish: next, page: null })}
                    value={dish}
                />
                <Choice
                    all={t('reviews.allStars')}
                    choices={STARS.map((one) => [
                        one,
                        t('reviews.stars', { count: Number(one) }),
                    ])}
                    hidesLabel
                    label={t('reviews.allStars')}
                    onChange={(next) => change({ page: null, stars: next })}
                    value={stars}
                />
            </div>
            {data === undefined && (
                <NotRead className="px-6 py-4" query={query} />
            )}
            <OldContent className="mx-6 my-4" query={query} />
            {data?.reviews.length === 0 && <Line>{emptyText}</Line>}
            {data?.reviews.map((review) => (
                <Review
                    key={`${review.id}:${review.answeredAt}`}
                    onDone={refresh}
                    review={review}
                />
            ))}
            {data && (
                <Pages
                    onPage={(next) => change({ page: String(next) })}
                    page={page}
                    perPage={PER_PAGE}
                    total={data.total}
                />
            )}
        </Container>
    );
}

export const config = defineRouteConfig({
    icon: Star,
    label: 'reviews.title',
    translationNs: 'customers',
});
