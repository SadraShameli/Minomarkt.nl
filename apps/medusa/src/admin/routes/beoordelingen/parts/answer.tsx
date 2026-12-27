import { Button, Label, Text, Textarea } from '@medusajs/ui';
import { LONGEST_REVIEW } from '@minomarkt/shared/values/lengths';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';

import { type ReviewForStaff, REVIEWS } from './read';

interface AnswerProps {
    readonly onDone: () => Promise<unknown>;
    readonly review: Pick<ReviewForStaff, 'answer' | 'answeredAt' | 'id'>;
}

export function Answer({ onDone, review }: AnswerProps) {
    const { t } = useTranslation('customers');
    const field = useId();
    const { isRunning, run } = useConfirmedAction();
    const [isWriting, setIsWriting] = useState(false);
    const [text, setText] = useState(review.answer ?? '');
    const letGo = useLeaveQuestion(
        isWriting && text !== (review.answer ?? ''),
    );

    async function save(answer: string | null): Promise<void> {
        const outcome = await run({
            address: `${REVIEWS}/${encodeURIComponent(review.id)}`,
            body: { answer, seen: review.answeredAt },
            title: t('reviews.answer.title'),
        });
        if (outcome.isDone) {
            letGo();
            setIsWriting(false);
            setText(answer ?? '');
        }
        await onDone();
    }

    function send(event: SubmitEvent): void {
        event.preventDefault();
        if (text.trim() !== '') {
            void save(text.trim());
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-2">
            {review.answer !== null && !isWriting && (
                <div className="border-ui-border-base border-l-2 pl-4">
                    <Text size="small" weight="plus">
                        {t('reviews.answer.title')}
                    </Text>
                    <Text
                        className="whitespace-pre-wrap"
                        dir="auto"
                        size="small"
                    >
                        {review.answer}
                    </Text>
                </div>
            )}
            <OwnerOnly>
                {isWriting ? (
                    <form
                        className="flex w-full flex-col gap-y-2"
                        onSubmit={send}
                    >
                        <Label htmlFor={field} size="small">
                            {t('reviews.answer.title')}
                        </Label>
                        <Textarea
                            id={field}
                            maxLength={LONGEST_REVIEW}
                            onChange={({ target }) => setText(target.value)}
                            rows={4}
                            value={text}
                        />
                        <Text className="text-ui-fg-subtle" size="small">
                            {t('reviews.answer.hint')}
                        </Text>
                        <div className="flex gap-x-2">
                            <Button
                                disabled={text.trim() === ''}
                                isLoading={isRunning}
                                size="small"
                                type="submit"
                            >
                                {t('reviews.answer.save')}
                            </Button>
                            <Button
                                onClick={() => {
                                    setIsWriting(false);
                                    setText(review.answer ?? '');
                                }}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('reviews.answer.cancel')}
                            </Button>
                        </div>
                    </form>
                ) : (
                    <div className="flex gap-x-2">
                        <Button
                            onClick={() => setIsWriting(true)}
                            size="small"
                            variant="secondary"
                        >
                            {t(
                                review.answer === null
                                    ? 'reviews.answer.write'
                                    : 'reviews.answer.change',
                            )}
                        </Button>
                        {review.answer !== null && (
                            <Button
                                isLoading={isRunning}
                                onClick={() => void save(null)}
                                size="small"
                                variant="secondary"
                            >
                                {t('reviews.answer.remove')}
                            </Button>
                        )}
                    </div>
                )}
            </OwnerOnly>
        </div>
    );
}
