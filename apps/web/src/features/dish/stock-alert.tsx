'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import type * as z from 'zod';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { answerInTime } from '~/lib/answer-in-time';

import { submitStockAlert } from './stock-alert-action';

const INVALID_EMAIL = 'Vul een geldig e-mailadres in.';

const StockAlertEntry = StockAlertInput.pick({ email: true });
type StockAlertEntry = z.infer<typeof StockAlertEntry>;

interface StockAlertProps {
    readonly dish: Pick<DishCard, 'availability' | 'id'>;
    readonly isEnabled: boolean;
}

function textOfProblem({ code }: Refusal): string {
    switch (code) {
        case ProblemCode.DetailsMissing: {
            return INVALID_EMAIL;
        }
        case ProblemCode.NotFound: {
            return 'Dit gerecht is niet meer uitverkocht of staat niet meer op de site. Vernieuw de pagina.';
        }
        case ProblemCode.MessageOff: {
            return 'Je kunt nu geen melding aanvragen.';
        }
        case ProblemCode.TooManyAttempts: {
            return 'Je hebt dit net al een paar keer gevraagd. Probeer het later opnieuw.';
        }
        default: {
            return GENERAL_FAULT;
        }
    }
}

function StockAlertForm({ dishId }: { readonly dishId: string }) {
    const id = useId();
    const [isAsked, setIsAsked] = useState(false);
    const { formState, handleSubmit, register, setError } =
        useForm<StockAlertEntry>({
            defaultValues: { email: '' },
            resolver: zodResolver(StockAlertEntry, {
                error: () => INVALID_EMAIL,
            }),
        });
    const { errors, isSubmitting } = formState;

    async function ask({ email }: StockAlertEntry): Promise<void> {
        const answer = await answerInTime(() =>
            submitStockAlert({ dishId, email }),
        );
        if (typeof answer === 'string') {
            setError('email', { message: answer });
        } else if (isProblem(answer)) {
            setError(
                'email',
                { message: textOfProblem(answer) },
                { shouldFocus: true },
            );
        } else {
            setIsAsked(true);
        }
    }

    if (isAsked) {
        return (
            <p role="status">
                Kijk in je e-mail. Had je deze melding nog niet, dan staat daar
                een link om hem te bevestigen.
            </p>
        );
    }

    return (
        <form
            aria-busy={isSubmitting}
            className="grid gap-space-16-20 noscript:hidden"
            method="post"
            noValidate
            onSubmit={(event) => {
                if (isSubmitting) {
                    event.preventDefault();
                    return;
                }
                void handleSubmit(ask)(event);
            }}
        >
            <Field data-invalid={errors.email !== undefined}>
                <FieldLabel>
                    Wil je een e-mail als dit gerecht er weer is?
                </FieldLabel>
                <Input
                    {...register('email')}
                    aria-describedby={errors.email && `${id}-error`}
                    aria-invalid={errors.email !== undefined}
                    aria-required
                    autoComplete="email"
                    id={id}
                    maxLength={LONGEST_EMAIL}
                    placeholder="Je e-mailadres"
                    type="email"
                />
                <FieldError className="text-primary-800" id={`${id}-error`}>
                    {errors.email?.message}
                </FieldError>
            </Field>
            <Button
                aria-disabled={isSubmitting}
                className="desktop:justify-self-start"
                type="submit"
                variant="dark"
            >
                Mail mij
            </Button>
        </form>
    );
}

export function StockAlert({ dish, isEnabled }: StockAlertProps) {
    return isEnabled && dish.availability === DishAvailability.SoldOut ? (
        <StockAlertForm dishId={dish.id} />
    ) : null;
}
