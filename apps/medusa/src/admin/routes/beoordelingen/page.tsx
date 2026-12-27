import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Star } from '@medusajs/icons';
import { Container, Heading, Select, Tabs, Text } from '@medusajs/ui';
import { ReviewState } from '@minomarkt/shared/values/people';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { Fault, Line } from '~/admin/components/customers/block';
import { Pages } from '~/admin/components/customers/pages';
import { OldContent } from '~/admin/components/old-content';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';

import { FoundReviews, REVIEWS, REVIEWS_KEY } from './parts/read.ts';
import { Review } from './parts/review.tsx';

const ALL = 'all';
const PER_PAGE = 20;
const STARS = ['5', '4', '3', '2', '1'] as const;
const TABS = [
    ReviewState.Waiting,
    ReviewState.Approved,
    ReviewState.Refused,
] as const;

interface FilterProps {
    readonly choices: readonly {
        readonly text: string;
        readonly value: string;
    }[];
    readonly label: string;
    readonly onChoose: (value: string | null) => void;
    readonly value: string | null;
}

function Filter({ choices, label, onChoose, value }: FilterProps) {
    return (
        <div className="w-56">
            <Select
                onValueChange={(next) => onChoose(next === ALL ? null : next)}
                size="small"
                value={value ?? ALL}
            >
                <Select.Trigger aria-label={label}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={ALL}>{label}</Select.Item>
                    {choices.map((choice) => (
                        <Select.Item key={choice.value} value={choice.value}>
                            {choice.text}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
        </div>
    );
}

export default function ReviewsPage() {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const [question, setQuestion] = useSearchParams();
    const state =
        TABS.find((one) => one === question.get('state')) ??
        ReviewState.Waiting;
    const page = Math.max(1, Math.trunc(Number(question.get('page')) || 1));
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
    const { data, isError, isPending, refetch } = query;

    const refresh = (): Promise<unknown> =>
        client.invalidateQueries({ queryKey: REVIEWS_KEY });

    function change(name: string, value: string | null): void {
        const next = new URLSearchParams(question);
        if (value === null) {
            next.delete(name);
        } else {
            next.set(name, value);
        }
        if (name !== 'page') {
            next.delete('page');
        }
        setQuestion(next, { replace: true });
    }

    const isNothingYet =
        data !== undefined &&
        Object.values(data.numbers).every((number) => number === 0);
    const isFiltered = question.has('dish') || question.has('stars');
    const emptyText = isNothingYet
        ? t('reviews.nothingYet')
        : isFiltered || state !== ReviewState.Waiting
          ? t('reviews.none')
          : t('reviews.nothingWaiting');

    return (
        <Container className="divide-y p-0">
            <div className="flex flex-col gap-y-1 px-6 py-4">
                <Heading>{t('reviews.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('reviews.rule')}
                </Text>
            </div>
            <Tabs onValueChange={(next) => change('state', next)} value={state}>
                <Tabs.List className="flex-wrap px-6 py-4">
                    {TABS.map((one) => (
                        <Tabs.Trigger key={one} value={one}>
                            {t(`reviews.states.${one}`)}
                            {data && ` (${data.numbers[one]})`}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
            </Tabs>
            <div className="flex flex-wrap gap-2 px-6 py-4">
                <Filter
                    choices={(data?.dishes ?? []).map(({ id, name }) => ({
                        text: name,
                        value: id,
                    }))}
                    label={t('reviews.allDishes')}
                    onChoose={(dish) => change('dish', dish)}
                    value={question.get('dish')}
                />
                <Filter
                    choices={STARS.map((stars) => ({
                        text: t('reviews.stars', { count: Number(stars) }),
                        value: stars,
                    }))}
                    label={t('reviews.allStars')}
                    onChoose={(stars) => change('stars', stars)}
                    value={question.get('stars')}
                />
            </div>
            {isPending && <Line>{t('loading')}</Line>}
            {isError && data === undefined && (
                <Fault onRetry={() => void refetch()} />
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
                    onPage={(next) => change('page', String(next))}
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
