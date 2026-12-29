'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';

import { FormEmailField } from '~/components/form-fields';
import {
    HumanCheck,
    type HumanCheckHandle,
} from '~/components/human-check/human-check';
import { wholeEmailWord } from '~/components/page/title-measure';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { CardPart } from '~/features/account/sign-in/auth-card';
import {
    AUTH_FORM,
    AUTH_INTRODUCTION,
    AUTH_LINK,
} from '~/features/account/sign-in/auth-look';
import { answerInTime } from '~/lib/answer-in-time';
import { HumanAction } from '~/lib/human-action';
import { Link } from '~/lib/i18n/navigation';

import { submitPasswordLink } from './actions';
import { askFault, type AskPasswordEntry, askPasswordEntry } from './schema';

export function BackToSignIn() {
    const t = useTranslations('signIn.sent');

    return (
        <Link
            className={AUTH_LINK}
            href={accountAddress(AccountSection.Overview)}
        >
            <span className="link-line-always">{t('back')}</span>
        </Link>
    );
}

interface AskPasswordProps {
    readonly onSent: () => void;
    readonly reason: string | null;
}

export function AskPassword({ onSent, reason }: AskPasswordProps) {
    const common = useTranslations('common');
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const t = useTranslations('signIn');
    const humanCheck = useRef<HumanCheckHandle>(null);
    const schema = useMemo(
        () => askPasswordEntry({ common, signIn: t }),
        [common, t],
    );
    const { formState, handleSubmit, register, setError } =
        useForm<AskPasswordEntry>({
            defaultValues: { email: '' },
            resolver: zodResolver(schema),
        });
    const { errors, isSubmitting } = formState;

    const ask = async (entry: AskPasswordEntry): Promise<void> => {
        const token = (await humanCheck.current?.takeToken()) ?? null;
        const answer = await answerInTime(() =>
            submitPasswordLink(entry, token),
        );
        if (typeof answer === 'string') {
            setError('email', { message: answer }, { shouldFocus: true });
        } else if (isProblem(answer)) {
            setError(
                'email',
                {
                    message:
                        answer.code === ProblemCode.NotVerified
                            ? faults('notVerified')
                            : (askFault({ common }, problems, answer) ??
                              faults('general')),
                },
                { shouldFocus: true },
            );
        } else {
            onSent();
        }
    };

    return (
        <CardPart>
            {reason !== null && (
                <Alert className="mb-space-12-14" variant="destructive">
                    {reason}
                </Alert>
            )}
            <p className={AUTH_INTRODUCTION}>
                {wholeEmailWord(t('newPassword.ask.text'))}
            </p>
            <form
                aria-busy={isSubmitting}
                className={AUTH_FORM}
                method="post"
                noValidate
                onFocus={() => humanCheck.current?.start()}
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void handleSubmit(ask)(event);
                }}
            >
                <FormEmailField
                    {...register('email')}
                    autoComplete="username"
                    error={errors.email?.message}
                    label={wholeEmailWord(common('email'))}
                />
                <HumanCheck
                    action={HumanAction.PasswordLink}
                    ref={humanCheck}
                />
                <Button
                    aria-disabled={isSubmitting}
                    className="w-full"
                    type="submit"
                    variant="dark"
                >
                    {t('newPassword.ask.button')}
                </Button>
            </form>
            <div className="mt-space-11-12">
                <BackToSignIn />
            </div>
        </CardPart>
    );
}
