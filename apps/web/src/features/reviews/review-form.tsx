'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    LONGEST_EMAIL,
    LONGEST_REVIEW,
    LONGEST_REVIEWER_NAME,
} from '@minomarkt/shared/values/lengths';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';
import type * as z from 'zod';

import { ReviewDone } from '~/components/drawings/review-done';
import { FormField, FormTextField } from '~/components/form-fields';
import {
    HumanCheck,
    type HumanCheckHandle,
} from '~/components/human-check/human-check';
import { LeaveQuestion } from '~/components/leave-question';
import { showMessage } from '~/components/messages/messages';
import { Enter } from '~/components/motion/enter';
import { PlainLink } from '~/components/page/plain-link';
import { TrapField } from '~/components/page/trap-field';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
    Field,
    FieldError,
    FieldLegend,
    FieldSet,
} from '~/components/ui/field';
import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { Textarea } from '~/components/ui/textarea';
import { measureReviewSubmit } from '~/features/measuring';
import { useVisitor } from '~/features/menu/visitor';
import { HumanAction } from '~/lib/human-action';
import { answered, Refused, Unanswered } from '~/lib/query/answered';
import { KeyOwner, queryKeys } from '~/lib/query/query-keys';
import { cn } from '~/lib/utils';

import { submitReview } from './review-action';
import {
    CustomerEntry,
    fieldTextsOf,
    GuestEntry,
    type ReviewEntry,
    ReviewField,
    type ReviewTexts,
    STARS,
    textOfIssue,
    textOfProblem,
} from './review-schema';

const CARD =
    'block rounded-[28px] bg-primary-100 px-4 py-5 text-primary-950 ring-0 desktop:rounded-[36px] desktop:p-9';

export interface ReviewFormProps {
    readonly dishId: string;
    readonly orderKey: string | undefined;
    readonly privacyUrl: string;
}

interface StarChoiceProps {
    readonly chosen: number | undefined;
    readonly error: string | undefined;
    readonly inputRef: ComponentProps<typeof RadioGroup>['inputRef'];
    readonly onBlur: () => void;
    readonly onChoose: (stars: number) => void;
}

function StarChoice({
    chosen,
    error,
    inputRef,
    onBlur,
    onChoose,
}: StarChoiceProps) {
    const t = useTranslations('dish.reviews');

    return (
        <FieldSet className="gap-0">
            <FieldLegend id="review-stars-label" variant="label">
                {t('yours')} <span aria-hidden>*</span>
            </FieldLegend>
            <RadioGroup
                aria-describedby={error && 'review-stars-error'}
                aria-invalid={error !== undefined}
                aria-labelledby="review-stars-label"
                aria-required
                className="group/stars ms-[calc((38px-var(--spacing-size-44-52))/2-5px)] flex w-fit gap-0"
                inputRef={inputRef}
                onBlur={onBlur}
                onValueChange={onChoose}
                value={chosen ?? null}
            >
                {STARS.map((star) => (
                    <Label
                        className={cn(
                            'relative mb-0 grid h-size-44-48 w-size-44-52 cursor-pointer place-items-center gap-0 rounded-corner-12-14 transition-colors group-hover/stars:text-primary-300 hover:text-primary-700 has-focus-visible:outline-3 has-focus-visible:outline-primary-700 has-[~label:hover]:text-primary-700',
                            star <= (chosen ?? 0)
                                ? 'text-primary-700'
                                : 'text-primary-300',
                        )}
                        key={star}
                    >
                        <RadioGroupItem
                            aria-label={t('stars', { count: star })}
                            className="absolute inset-0 aspect-auto size-full cursor-pointer opacity-0 after:hidden"
                            value={star}
                        />
                        <Star className="size-[38px] fill-current stroke-primary-700" />
                        <span className="sr-only">
                            {t('stars', { count: star })}
                        </span>
                    </Label>
                ))}
            </RadioGroup>
            <Field>
                <FieldError id="review-stars-error">{error}</FieldError>
            </Field>
        </FieldSet>
    );
}

function Thanks() {
    const t = useTranslations('dish.reviews');
    const text = useRef<HTMLDivElement>(null);

    useEffect(() => {
        text.current?.focus();
    }, []);

    return (
        <Card className={CARD}>
            <div
                className="flex flex-col items-center py-5 text-center text-balance outline-none desktop:py-12"
                ref={text}
                role="status"
                tabIndex={-1}
            >
                <Enter effect="drawing">
                    <ReviewDone className="mb-space-20-24 h-[94px] w-auto desktop:h-[140px]" />
                </Enter>
                <Enter effect="rise">
                    <p className="mt-space-11-12 text-[16px] leading-[1.4] desktop:text-[20px]">
                        {t('thanks')}
                    </p>
                </Enter>
            </div>
        </Card>
    );
}

export function ReviewForm({ dishId, orderKey, privacyUrl }: ReviewFormProps) {
    const t = useTranslations('dish.reviews');
    const common = useTranslations('common');
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const texts: ReviewTexts = {
        fault: faults('general'),
        invalidEmail: common('invalidEmail'),
        notVerified: faults('notVerified'),
        otherCustomer: problems('otherCustomer'),
        t,
    };
    const { customerId: reviewer, reload } = useVisitor();
    const [asksWho, setAsksWho] = useState(false);
    const isSignedIn = reviewer !== null && !asksWho;
    const trap = useRef<HTMLInputElement>(null);
    const client = useQueryClient();
    const humanCheck = useRef<HumanCheckHandle>(null);
    const mutationKey = [
        ...(reviewer === null
            ? [KeyOwner.Visitor]
            : queryKeys.person(reviewer)),
        'review',
        dishId,
    ];
    const schema: z.ZodType<ReviewEntry, ReviewEntry> = isSignedIn
        ? CustomerEntry
        : GuestEntry;
    const { control, formState, handleSubmit, register, setError } =
        useForm<ReviewEntry>({
            defaultValues: { email: '', name: '', text: '' },
            resolver: zodResolver(schema, {
                error: (issue) => textOfIssue(issue, texts),
            }),
        });
    const { dirtyFields, errors } = formState;

    function showProblem(problem: ShopProblem): void {
        const wrong =
            problem.code === ProblemCode.DetailsMissing
                ? fieldTextsOf(problem.values.fields, texts)
                : [];
        if (wrong.length === 0) {
            showMessage({
                kind: 'error',
                source: 'form',
                text: textOfProblem(problem, texts),
            });
            return;
        }
        const needsWho = wrong.some(
            ({ field }) =>
                field === ReviewField.Name || field === ReviewField.Email,
        );
        if (needsWho) {
            flushSync(() => {
                setAsksWho(true);
            });
        }
        for (const [index, { field, text }] of wrong.entries()) {
            setError(field, { message: text }, { shouldFocus: index === 0 });
        }
    }

    const { isPending, isSuccess, mutate } = useMutation({
        mutationFn: async (entry: ReviewEntry) => {
            const trapped = trap.current?.value ?? '';
            const token = (await humanCheck.current?.takeToken()) ?? null;
            const answer = await answered(() =>
                submitReview(
                    { ...entry, dishId, orderKey, trap: trapped },
                    reviewer,
                    token,
                ),
            );
            return { answer, isTrapped: trapped !== '' };
        },
        mutationKey,
        networkMode: 'always',
        onError: (error) => {
            if (error instanceof Unanswered) {
                showMessage({
                    kind: 'error',
                    source: 'form',
                    text: error.text,
                });
                return;
            }
            if (!(error instanceof Refused)) {
                throw error;
            }
            showProblem(error.refusal);
            if (error.refusal.code === ProblemCode.ChangedMeanwhile) {
                void reload();
            }
        },
        onSuccess: ({ answer, isTrapped }) => {
            if (!isTrapped) {
                measureReviewSubmit(answer);
            }
        },
    });

    function send(entry: ReviewEntry): void {
        if (client.isMutating({ mutationKey }) === 0) {
            mutate(entry);
        }
    }

    if (isSuccess) {
        return <Thanks />;
    }

    return (
        <Card className={cn(CARD, 'noscript:hidden')}>
            <form
                aria-busy={isPending}
                aria-labelledby="review-form-title"
                className="grid gap-space-16-20"
                method="post"
                noValidate
                onFocus={() => humanCheck.current?.start()}
                onSubmit={(event) => {
                    void handleSubmit(send)(event);
                }}
            >
                <h3
                    className="text-[25px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px]"
                    id="review-form-title"
                >
                    {t('write')}
                </h3>
                <Controller
                    control={control}
                    name={ReviewField.Stars}
                    render={({ field }) => (
                        <StarChoice
                            chosen={field.value}
                            error={errors.stars?.message}
                            inputRef={field.ref}
                            onBlur={field.onBlur}
                            onChoose={field.onChange}
                        />
                    )}
                />
                <FormField
                    error={errors.text?.message}
                    isRequired
                    label={t('what')}
                >
                    <Textarea
                        {...register(ReviewField.Text)}
                        aria-required
                        className="min-h-size-146-170 resize-none"
                        maxLength={LONGEST_REVIEW}
                    />
                </FormField>
                {!isSignedIn && (
                    <div className="grid grid-cols-1 gap-space-16-20 desktop:grid-cols-2">
                        <FormTextField
                            {...register(ReviewField.Name)}
                            autoComplete="name"
                            error={errors.name?.message}
                            isRequired
                            label={common('name')}
                            maxLength={LONGEST_REVIEWER_NAME}
                        />
                        <FormTextField
                            {...register(ReviewField.Email)}
                            autoComplete="email"
                            error={errors.email?.message}
                            isRequired
                            label={common('email')}
                            maxLength={LONGEST_EMAIL}
                            type="email"
                        />
                    </div>
                )}
                <TrapField id="review-trap" ref={trap} />
                <HumanCheck action={HumanAction.Review} ref={humanCheck} />
                <Button
                    aria-disabled={isPending}
                    className="desktop:justify-self-start"
                    type="submit"
                    variant="dark"
                >
                    {t('send')}
                </Button>
                <p className="text-[16px]">
                    {isSignedIn && `${t('account')} `}
                    {t.rich('agree', {
                        link: (words) => (
                            <PlainLink
                                className="font-bold"
                                href={privacyUrl}
                                rel="noopener"
                                target="_blank"
                            >
                                <span className="link-line-always">
                                    {words}
                                </span>
                            </PlainLink>
                        ),
                    })}
                </p>
            </form>
            <LeaveQuestion isTyped={dirtyFields.text === true} />
        </Card>
    );
}
