'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { AccountPlace } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ReactNode,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';
import type * as z from 'zod/mini';

import { FormEmailField, FormPasswordField } from '~/components/form-fields';
import {
    HumanCheck,
    type HumanCheckHandle,
} from '~/components/human-check/human-check';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldLabel } from '~/components/ui/field';
import { returnAddress } from '~/features/account/frame/sections';
import { answerInTime } from '~/lib/answer-in-time';
import { HumanAction } from '~/lib/human-action';
import { Link } from '~/lib/i18n/navigation';
import { openAddress } from '~/lib/i18n/open-address';
import { neverChanges } from '~/lib/never-changes';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { submitPassword, submitSignInLink } from './actions';
import { CardPart } from './auth-card';
import { AUTH_FORM, AUTH_LINK } from './auth-look';
import { linkEntry, passwordEntry, type SignInEntry } from './schema';

interface PasswordPartProps {
    readonly field: Omit<
        ComponentProps<typeof FormPasswordField>,
        'autoComplete' | 'label'
    >;
    readonly isBusy: boolean;
    readonly isShown: boolean;
    readonly staySignedIn: ReactNode;
}

function PasswordPart({
    field,
    isBusy,
    isShown,
    staySignedIn,
}: PasswordPartProps) {
    const t = useTranslations('signIn.card');

    return (
        <div
            className="grid gap-[inherit]"
            data-password-shown={isShown ? '' : undefined}
            hidden={!isShown}
        >
            <FormPasswordField
                {...field}
                autoComplete="current-password"
                isRequired
                label={t('password')}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-space-16-20">
                {staySignedIn}
                <Link className={AUTH_LINK} href={routes.account.password}>
                    <span className="link-line-always">{t('forgotten')}</span>
                </Link>
            </div>
            <Button
                aria-disabled={isBusy}
                className="w-full"
                type={isShown ? 'submit' : 'button'}
                variant="dark"
            >
                {t('signIn')}
            </Button>
        </div>
    );
}

const NO_LINK_TODAY: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.MailLimit,
    ProblemCode.MessageOff,
]);

interface SignInFault {
    readonly field: 'email' | 'password';
    readonly text: string;
}

function useSignInFault(): (problem: Refusal) => SignInFault {
    const common = useTranslations('common');
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');

    return (problem) => ({
        field: problem.code === ProblemCode.SignInFailed ? 'password' : 'email',
        text:
            (problem.code === ProblemCode.NotVerified
                ? faults('notVerified')
                : accountProblemText(
                      problems,
                      problem,
                      AccountMoment.SignIn,
                  )) ??
            (problem.code === ProblemCode.InvalidEmail
                ? common('invalidEmail')
                : faults('general')),
    });
}

function needsPassword({ code }: Refusal): boolean {
    return NO_LINK_TODAY.has(code);
}

function holdsPassword(form: HTMLFormElement | null): boolean {
    const field = form?.elements.namedItem('password');
    return field instanceof HTMLInputElement && field.value !== '';
}

export interface SignInCardProps {
    readonly address?: string;
    readonly googleButton?: ReactNode;
    readonly notice?: string | undefined;
    readonly onLinkSent: () => void;
    readonly returnTo: AccountPlace;
}

export function SignInCard({
    address,
    googleButton,
    notice,
    onLinkSent,
    returnTo,
}: SignInCardProps) {
    const common = useTranslations('common');
    const t = useTranslations('signIn');
    const signInFault = useSignInFault();
    const form = useRef<HTMLFormElement>(null);
    const humanCheck = useRef<HumanCheckHandle>(null);
    const isFilledIn = useSyncExternalStore(
        neverChanges,
        () => holdsPassword(form.current),
        () => false,
    );
    const [asksPassword, setAsksPassword] = useState<boolean | null>(null);
    const isPasswordShown = asksPassword ?? isFilledIn;
    const schema = useMemo(
        (): z.ZodMiniType<SignInEntry, SignInEntry> =>
            (isPasswordShown ? passwordEntry : linkEntry)({
                common,
                signIn: t,
            }),
        [common, isPasswordShown, t],
    );
    const {
        clearErrors,
        control,
        formState,
        getValues,
        handleSubmit,
        register,
        setError,
        setFocus,
    } = useForm<SignInEntry>({
        defaultValues: { email: '', staySignedIn: false },
        resolver: zodResolver(schema),
    });
    const { errors, isSubmitting } = formState;

    const change = (isShown: boolean): void => {
        flushSync(() => {
            clearErrors();
            setAsksPassword(isShown);
        });
        setFocus(isShown && getValues('email') ? 'password' : 'email');
    };

    const showProblem = (problem: Refusal): void => {
        const { field, text } = signInFault(problem);
        if (!isPasswordShown && needsPassword(problem)) {
            flushSync(() => setAsksPassword(true));
        }
        setError(field, { message: text }, { shouldFocus: true });
    };

    const send = async (entry: SignInEntry): Promise<void> => {
        const { email, password, staySignedIn } = entry;
        const token = (await humanCheck.current?.takeToken()) ?? null;
        const answer = await answerInTime(() =>
            isPasswordShown
                ? submitPassword({ email, password, staySignedIn }, token)
                : submitSignInLink({ email, returnTo }, token),
        );
        if (typeof answer === 'string') {
            setError('email', { message: answer }, { shouldFocus: true });
        } else if (isProblem(answer)) {
            showProblem(answer);
        } else if (isPasswordShown) {
            openAddress(address ?? returnAddress(returnTo));
        } else {
            onLinkSent();
        }
    };

    return (
        <>
            {notice && (
                <Alert className="mb-space-12-14">
                    {wholeEmailWord(notice)}
                </Alert>
            )}
            {googleButton && !isPasswordShown && (
                <CardPart>
                    {googleButton}
                    <p className="mt-[calc(8px+var(--account-room)*0.03)] mb-[calc(4px+var(--account-room)*0.03)] text-center text-15-16 leading-[1.3] smallest:mt-[5px] smallest:mb-0 smallest:text-[14px] lowest:mt-[5px] lowest:mb-0">
                        {wholeEmailWord(t('card.orByEmail'))}
                    </p>
                </CardPart>
            )}
            <form
                aria-busy={isSubmitting}
                className={AUTH_FORM}
                data-sign-in-form=""
                method="post"
                noValidate
                onFocus={() => humanCheck.current?.start()}
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void handleSubmit(send)(event);
                }}
                ref={form}
            >
                <HumanCheck action={HumanAction.SignIn} ref={humanCheck} />
                <CardPart>
                    <FormEmailField
                        {...register('email')}
                        autoComplete="username"
                        error={errors.email?.message}
                        label={wholeEmailWord(common('email'))}
                    />
                </CardPart>
                {!isPasswordShown && (
                    <CardPart className="grid gap-[inherit]">
                        <Button
                            aria-disabled={isSubmitting}
                            className="w-full"
                            type="submit"
                            variant="dark"
                        >
                            {t('card.next')}
                        </Button>
                        <p className="text-15-16 leading-[1.35] text-pretty">
                            {t('card.nextText')}
                        </p>
                    </CardPart>
                )}
                <CardPart className="grid gap-[inherit]">
                    <PasswordPart
                        field={{
                            ...register('password', {
                                onChange: () => setAsksPassword(true),
                            }),
                            error: errors.password?.message,
                        }}
                        isBusy={isSubmitting}
                        isShown={isPasswordShown}
                        staySignedIn={
                            <Controller
                                control={control}
                                name="staySignedIn"
                                render={({
                                    field: { name, onChange, value, ...field },
                                }) => (
                                    <Field
                                        className="min-h-touch items-center"
                                        orientation="horizontal"
                                    >
                                        <Checkbox
                                            {...field}
                                            checked={value}
                                            onCheckedChange={onChange}
                                        />
                                        <FieldLabel>
                                            {t('card.stay')}
                                        </FieldLabel>
                                    </Field>
                                )}
                            />
                        }
                    />
                    <Button
                        className={cn(AUTH_LINK, 'justify-self-start')}
                        onClick={() => change(!isPasswordShown)}
                        size="none"
                        variant="plain"
                    >
                        <span className="link-line-always text-start">
                            {wholeEmailWord(
                                isPasswordShown
                                    ? t('card.withLink')
                                    : t('card.withPassword'),
                            )}
                        </span>
                    </Button>
                </CardPart>
            </form>
        </>
    );
}
