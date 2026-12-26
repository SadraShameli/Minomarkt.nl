'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import {
    LONGEST_REVIEW,
    LONGEST_REVIEWER_NAME,
} from '@minomarkt/shared/shapes/people';
import { useInView } from 'motion/react';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';
import type * as z from 'zod';

import { ReviewDone } from '~/components/drawings/review-done';
import { Icon, IconName } from '~/components/icons';
import { showMessage } from '~/components/messages/messages';
import { Enter } from '~/components/motion/enter';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
    Field,
    FieldError,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { Textarea } from '~/components/ui/textarea';
import { measureReviewSubmit } from '~/features/measuring';
import { cn } from '~/lib/utils';

import {
    hasCustomerSession,
    type ReviewAnswer,
    type ReviewForm as SentForm,
    submitReview,
} from './review-action';
import {
    CustomerEntry,
    fieldTextsOf,
    GENERAL_FAULT,
    GuestEntry,
    type ReviewEntry,
    ReviewField,
    STARS,
    textOfIssue,
    textOfProblem,
    TOO_SLOW,
} from './review-schema';

const KEY_PARAMETER = 'key';
const LONGEST_WAIT_MS = 30_000;
const NEAR_VIEW = '600px 0px';
const CARD =
    'block rounded-[28px] bg-primary-100 px-4 py-5 text-primary-950 ring-0 desktop:rounded-[36px] desktop:p-9';

interface ReviewFormProps {
    readonly dishId: string;
    readonly privacyUrl: string;
}

interface StarChoiceProps {
    readonly chosen: number | undefined;
    readonly error: string | undefined;
    readonly inputRef: ComponentProps<typeof RadioGroup>['inputRef'];
    readonly onBlur: () => void;
    readonly onChoose: (stars: number) => void;
}

interface TextFieldProps extends ComponentProps<typeof Input> {
    readonly error: string | undefined;
    readonly id: string;
    readonly label: string;
}

function useOrderKey(): string | undefined {
    const [orderKey, setOrderKey] = useState<string>();

    useEffect(() => {
        const afterRouter = window.setTimeout(() => {
            const address = new URL(window.location.href);
            const key = address.searchParams.get(KEY_PARAMETER);
            if (key !== null) {
                setOrderKey(key);
                address.searchParams.delete(KEY_PARAMETER);
                window.history.replaceState(null, '', address);
            }
        });
        return () => {
            window.clearTimeout(afterRouter);
        };
    }, []);

    return orderKey;
}

async function sendInTime(form: SentForm): Promise<ReviewAnswer | string> {
    let clock: number | undefined;
    const tooSlow = new Promise<string>((resolve) => {
        clock = window.setTimeout(resolve, LONGEST_WAIT_MS, TOO_SLOW);
    });
    try {
        return await Promise.race([submitReview(form), tooSlow]);
    } catch {
        return GENERAL_FAULT;
    } finally {
        window.clearTimeout(clock);
    }
}

function StarChoice({
    chosen,
    error,
    inputRef,
    onBlur,
    onChoose,
}: StarChoiceProps) {
    return (
        <FieldSet className="gap-0">
            <FieldLegend id="review-stars-label" variant="label">
                Jouw beoordeling <span aria-hidden>*</span>
            </FieldLegend>
            <RadioGroup
                aria-describedby={error && 'review-stars-error'}
                aria-invalid={error !== undefined}
                aria-labelledby="review-stars-label"
                aria-required
                className="group/stars ml-[calc((38px-var(--spacing-size-52))/2-5px)] flex w-fit gap-0"
                inputRef={inputRef}
                onBlur={onBlur}
                onValueChange={onChoose}
                value={chosen ?? null}
            >
                {STARS.map((star) => (
                    <Label
                        className={cn(
                            'relative grid h-size-48 w-size-52 cursor-pointer place-items-center gap-0 rounded-corner-14 transition-colors group-hover/stars:text-primary-300 hover:text-primary-700 has-focus-visible:outline-3 has-focus-visible:outline-primary-700 has-[~label:hover]:text-primary-700',
                            star <= (chosen ?? 0)
                                ? 'text-primary-700'
                                : 'text-primary-300',
                        )}
                        key={star}
                    >
                        <RadioGroupItem
                            className="absolute inset-0 aspect-auto size-full cursor-pointer opacity-0 after:hidden"
                            value={star}
                        />
                        <Icon
                            className="size-[38px] fill-current stroke-primary-700"
                            name={IconName.Star}
                        />
                        <span className="sr-only">
                            {star} {star === 1 ? 'ster' : 'sterren'}
                        </span>
                    </Label>
                ))}
            </RadioGroup>
            <FieldError id="review-stars-error">{error}</FieldError>
        </FieldSet>
    );
}

function TextField({ error, id, label, ...input }: TextFieldProps) {
    return (
        <Field data-invalid={error !== undefined}>
            <FieldLabel htmlFor={id}>
                {label} <span aria-hidden>*</span>
            </FieldLabel>
            <Input
                {...input}
                aria-describedby={error && `${id}-error`}
                aria-invalid={error !== undefined}
                aria-required
                id={id}
            />
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}

function Thanks() {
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
                    <ReviewDone className="mb-space-24 h-[94px] w-auto desktop:h-[140px]" />
                </Enter>
                <Enter effect="rise">
                    <p className="mt-space-12 text-[16px] leading-[1.4] desktop:text-[20px]">
                        Bedankt voor je beoordeling! We controleren elke
                        beoordeling voordat deze online komt.
                    </p>
                </Enter>
            </div>
        </Card>
    );
}

export function ReviewForm({ dishId, privacyUrl }: ReviewFormProps) {
    const [isSignedIn, setIsSignedIn] = useState(false);
    const [isSent, setIsSent] = useState(false);
    const place = useRef<HTMLFormElement>(null);
    const trap = useRef<HTMLInputElement>(null);
    const isSending = useRef(false);
    const orderKey = useOrderKey();
    const isNear = useInView(place, { margin: NEAR_VIEW, once: true });
    const schema: z.ZodType<ReviewEntry, ReviewEntry> = isSignedIn
        ? CustomerEntry
        : GuestEntry;
    const { control, formState, handleSubmit, register, setError } =
        useForm<ReviewEntry>({
            defaultValues: { email: '', name: '', text: '' },
            resolver: zodResolver(schema, { error: textOfIssue }),
        });
    const { errors, isSubmitting } = formState;

    useEffect(() => {
        if (isNear) {
            hasCustomerSession().then(setIsSignedIn, () => {
                setIsSignedIn(false);
            });
        }
    }, [isNear]);

    function showProblem(problem: ShopProblem): void {
        const texts =
            problem.code === ProblemCode.DetailsMissing
                ? fieldTextsOf(problem.values.fields)
                : [];
        if (texts.length === 0) {
            showMessage({
                kind: 'error',
                source: 'form',
                text: textOfProblem(problem),
            });
            return;
        }
        const asksWho = texts.some(
            ({ field }) =>
                field === ReviewField.Name || field === ReviewField.Email,
        );
        if (asksWho) {
            flushSync(() => {
                setIsSignedIn(false);
            });
        }
        for (const [index, { field, text }] of texts.entries()) {
            setError(field, { message: text }, { shouldFocus: index === 0 });
        }
    }

    async function send(entry: ReviewEntry): Promise<void> {
        if (isSending.current) {
            return;
        }
        isSending.current = true;
        const trapped = trap.current?.value ?? '';
        const answer = await sendInTime({
            ...entry,
            dishId,
            orderKey,
            trap: trapped,
        });
        isSending.current = false;
        if (typeof answer === 'string') {
            showMessage({ kind: 'error', source: 'form', text: answer });
        } else if ('code' in answer) {
            showProblem(answer);
        } else {
            if (trapped === '') {
                measureReviewSubmit(answer);
            }
            setIsSent(true);
        }
    }

    if (isSent) {
        return <Thanks />;
    }

    return (
        <Card className={cn(CARD, 'noscript:hidden')}>
            <form
                aria-busy={isSubmitting}
                aria-labelledby="review-form-title"
                className="grid gap-space-20"
                method="post"
                noValidate
                onSubmit={(event) => {
                    void handleSubmit(send)(event);
                }}
                ref={place}
            >
                <h3
                    className="text-[25px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px]"
                    id="review-form-title"
                >
                    Schrijf een beoordeling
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
                <Field data-invalid={errors.text !== undefined}>
                    <FieldLabel htmlFor="review-text">
                        Wat vond je ervan? <span aria-hidden>*</span>
                    </FieldLabel>
                    <Textarea
                        {...register(ReviewField.Text)}
                        aria-describedby={errors.text && 'review-text-error'}
                        aria-invalid={errors.text !== undefined}
                        aria-required
                        className="min-h-size-170 resize-none"
                        id="review-text"
                        maxLength={LONGEST_REVIEW}
                    />
                    <FieldError id="review-text-error">
                        {errors.text?.message}
                    </FieldError>
                </Field>
                {!isSignedIn && (
                    <div className="grid grid-cols-1 gap-space-20 desktop:grid-cols-2">
                        <TextField
                            {...register(ReviewField.Name)}
                            autoComplete="name"
                            error={errors.name?.message}
                            id="review-name"
                            label="Naam"
                            maxLength={LONGEST_REVIEWER_NAME}
                        />
                        <TextField
                            {...register(ReviewField.Email)}
                            autoComplete="email"
                            error={errors.email?.message}
                            id="review-email"
                            label="E-mailadres"
                            maxLength={LONGEST_EMAIL}
                            type="email"
                        />
                    </div>
                )}
                <div
                    aria-hidden
                    className="absolute -left-[10000px] size-px overflow-hidden"
                >
                    <Label htmlFor="review-trap">Laat dit veld leeg</Label>
                    <Input
                        autoComplete="off"
                        data-1p-ignore
                        data-bwignore="true"
                        data-form-type="other"
                        data-lpignore="true"
                        id="review-trap"
                        ref={trap}
                        tabIndex={-1}
                    />
                </div>
                <Button
                    aria-disabled={isSubmitting}
                    className="desktop:justify-self-start"
                    type="submit"
                    variant="dark"
                >
                    Beoordeling versturen
                </Button>
                <p className="text-[16px]">
                    {isSignedIn &&
                        'Je beoordeling krijgt de naam van je account. '}
                    Door een beoordeling te plaatsen ga je akkoord met ons{' '}
                    <a
                        className="font-bold"
                        href={privacyUrl}
                        rel="noopener"
                        target="_blank"
                    >
                        <span className="link-line-always">privacybeleid</span>
                    </a>
                    .
                </p>
            </form>
        </Card>
    );
}
