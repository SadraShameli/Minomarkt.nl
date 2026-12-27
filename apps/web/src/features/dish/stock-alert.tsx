'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { LONGEST_EMAIL } from '@minomarkt/shared/values/lengths';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod/mini';

import { FormTextField } from '~/components/form-fields';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';
import type { Translator } from '~/lib/i18n/translator';

import { submitStockAlert } from './stock-alert-action';

const StockAlertEntry = z.object({
    email: z.pipe(
        z.string().check(z.trim(), z.maxLength(LONGEST_EMAIL)),
        z.email(),
    ),
});
type StockAlertEntry = z.infer<typeof StockAlertEntry>;

interface StockAlertProps {
    readonly dish: Pick<DishCard, 'availability' | 'id'>;
    readonly isEnabled: boolean;
}

function textOfProblem(
    { code }: Refusal,
    t: Translator<'common'>,
    fault: string,
): string {
    switch (code) {
        case ProblemCode.DetailsMissing: {
            return t('invalidEmail');
        }
        case ProblemCode.NotFound: {
            return t('stockAlert.gone');
        }
        case ProblemCode.MessageOff: {
            return t('stockAlert.off');
        }
        case ProblemCode.TooManyAttempts: {
            return t('stockAlert.tooMany');
        }
        default: {
            return fault;
        }
    }
}

function StockAlertForm({ dishId }: { readonly dishId: string }) {
    const t = useTranslations('common');
    const faults = useTranslations('faults');
    const [isAsked, setIsAsked] = useState(false);
    const { formState, handleSubmit, register, setError } =
        useForm<StockAlertEntry>({
            defaultValues: { email: '' },
            resolver: zodResolver(StockAlertEntry, {
                error: () => t('invalidEmail'),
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
                { message: textOfProblem(answer, t, faults('general')) },
                { shouldFocus: true },
            );
        } else {
            setIsAsked(true);
        }
    }

    if (isAsked) {
        return <p role="status">{t('stockAlert.asked')}</p>;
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
            <FormTextField
                {...register('email')}
                aria-required
                autoComplete="email"
                error={errors.email?.message}
                errorProps={{ className: 'text-primary-800' }}
                label={t('stockAlert.question')}
                maxLength={LONGEST_EMAIL}
                placeholder={t('stockAlert.placeholder')}
                type="email"
            />
            <Button
                aria-disabled={isSubmitting}
                className="desktop:justify-self-start"
                type="submit"
                variant="dark"
            >
                {t('stockAlert.send')}
            </Button>
        </form>
    );
}

export function StockAlert({ dish, isEnabled }: StockAlertProps) {
    return isEnabled && dish.availability === DishAvailability.SoldOut ? (
        <StockAlertForm dishId={dish.id} />
    ) : null;
}
