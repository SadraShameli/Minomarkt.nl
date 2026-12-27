import { Badge, Button, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { ReviewState } from '@minomarkt/shared/values/people';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

import { Answer } from './answer';
import { type ReviewForStaff, REVIEWS } from './read';

const NEXT_STATES: Readonly<Record<ReviewState, readonly ReviewState[]>> = {
    [ReviewState.Approved]: [ReviewState.Refused, ReviewState.Waiting],
    [ReviewState.Refused]: [ReviewState.Approved, ReviewState.Waiting],
    [ReviewState.Waiting]: [ReviewState.Approved, ReviewState.Refused],
};

interface ReviewProps {
    readonly onDone: () => Promise<unknown>;
    readonly review: ReviewForStaff;
}

function Decisions({ onDone, review }: ReviewProps) {
    const { t } = useTranslation('customers');
    const { isRunning, run } = useConfirmedAction();
    const possible = NEXT_STATES[review.state].filter(
        (state) => state !== ReviewState.Approved || review.text !== null,
    );

    async function decide(state: ReviewState): Promise<void> {
        await run({
            address: `${REVIEWS}/${encodeURIComponent(review.id)}`,
            body: { seen: review.state, state },
            title: t(`reviews.decide.${state}`),
        });
        await onDone();
    }

    return (
        <div className="flex flex-wrap gap-2">
            {possible.map((state) => (
                <Button
                    isLoading={isRunning}
                    key={state}
                    onClick={() => void decide(state)}
                    size="small"
                    variant={
                        state === ReviewState.Approved ? 'primary' : 'secondary'
                    }
                >
                    {t(`reviews.decide.${state}`)}
                </Button>
            ))}
        </div>
    );
}

export function Review({ onDone, review }: ReviewProps) {
    const { t } = useTranslation('customers');
    const { decidedAt, decidedBy, dish, name, order, stars, text } = review;
    return (
        <article className="flex flex-col gap-y-3 px-6 py-4">
            <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">
                    {dish.name}
                </Text>
                <Text size="small">
                    {stars === null
                        ? t('reviews.noStars')
                        : t('reviews.stars', { count: stars })}
                </Text>
                <Badge
                    color={review.realBuyer ? 'green' : 'grey'}
                    size="2xsmall"
                >
                    {t(
                        review.realBuyer
                            ? 'reviews.realBuyer'
                            : 'reviews.unchecked',
                    )}
                </Badge>
                {order && (
                    <Text asChild size="small">
                        <Link to={`/orders/${order.id}`}>#{order.number}</Link>
                    </Text>
                )}
            </div>
            <Text className="whitespace-pre-wrap" dir="auto" size="small">
                {text ?? t('reviews.erased')}
            </Text>
            <Text className="text-ui-fg-subtle" size="small">
                <bdi>{(name ?? '') || t('reviews.noName')}</bdi> ·{' '}
                {momentText(review.receivedAt)}
                {decidedAt &&
                    decidedBy &&
                    ` · ${t(`reviews.decided.${review.state}`, {
                        day: momentText(decidedAt),
                        person: decidedBy.name,
                    })}`}
            </Text>
            <OwnerOnly>
                <Decisions onDone={onDone} review={review} />
            </OwnerOnly>
            <Answer onDone={onDone} review={review} />
        </article>
    );
}
