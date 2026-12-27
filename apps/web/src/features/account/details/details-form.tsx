'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import {
    FormEmailField,
    FormPasswordField,
    FormTextField,
} from '~/components/form-fields';
import { LeaveQuestion } from '~/components/leave-question';
import { showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { FieldGroup } from '~/components/ui/field';
import {
    AccountPart,
    PART_TEXT,
    PARTS,
    PartTitle,
    SaveRow,
} from '~/features/account/account-part';
import { AddressFields } from '~/features/account/addresses/address-fields';
import {
    keepDraft,
    takeDraft,
    useDraftKeeper,
} from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { submitDetails } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';
import {
    afterPhoneCheck,
    isPhoneSoFar,
    loadPhoneCheck,
} from '~/lib/phone-check';

import {
    ADDRESS_NAMES,
    checkedDetails,
    DetailsDraft,
    type DetailsEntry,
    detailsOf,
    savedMessage,
} from './schema';
import { showFault, useRefusal } from './use-refusal';

const NAMES = [
    { autoComplete: 'given-name', name: 'firstName', width: 'half' },
    { autoComplete: 'family-name', name: 'lastName', width: 'half' },
    { autoComplete: 'nickname', name: 'displayName', width: 'wide' },
] as const;

interface DetailsFormProps {
    readonly account: Account;
    readonly address: MedusaAddress | null;
    readonly hasSearch: boolean;
}

export function DetailsForm({ account, address, hasSearch }: DetailsFormProps) {
    const locale = useLocale();
    const common = useTranslations('common');
    const problems = useTranslations('problems.account');
    const signIn = useTranslations('signIn');
    const t = useTranslations('account');
    const followRefusal = useRefusal();
    const schema = useMemo(
        () =>
            checkedDetails(
                { account: t, common, signIn },
                account,
                isPhoneSoFar,
            ),
        [account, common, signIn, t],
    );
    const router = useRouter();
    const stored = detailsOf(account, address);
    const form = useForm<DetailsEntry>({
        defaultValues: stored,
        resolver: afterPhoneCheck(zodResolver(schema)),
    });
    const { defaultValues, errors, isDirty, isSubmitting } = form.formState;
    const draftOwner = {
        address: accountAddress(AccountSection.Details),
        customerId: account.customerId,
    };

    const keepEntry = (): void => keepDraft(draftOwner, form.getValues());
    const place = useDraftKeeper(keepEntry);

    const takeEarlier = useEffectEvent(() => {
        const draft = DetailsDraft.safeParse(takeDraft(draftOwner));
        if (draft.success) {
            form.reset(
                { ...stored, ...draft.data },
                { keepDefaultValues: true },
            );
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    function follow(problem: Refusal): void {
        if (problem.code === ProblemCode.NotAllowed) {
            keepEntry();
        }
        followRefusal(problem);
        if (problem.code === ProblemCode.ChangedMeanwhile) {
            router.refresh();
        }
    }

    function showEmailProblem(problem: Refusal): void {
        const text = accountProblemText(
            problems,
            problem,
            AccountMoment.EmailChange,
        );
        const explain = (name: 'currentPassword' | 'email', message: string) =>
            form.setError(name, { message }, { shouldFocus: true });
        switch (problem.code) {
            case ProblemCode.AddressInUse: {
                explain('email', text ?? t('details.noConfirmation'));
                break;
            }
            case ProblemCode.DetailsMissing:
            case ProblemCode.WrongPassword: {
                explain(
                    'currentPassword',
                    text ?? t('details.passwordForEmail'),
                );
                break;
            }
            case ProblemCode.InvalidEmail: {
                explain('email', common('invalidEmail'));
                break;
            }
            case ProblemCode.NotAllowed: {
                follow(problem);
                break;
            }
            default: {
                showFault(text ?? t('details.noConfirmation'));
            }
        }
    }

    function confirm(newEmail: string | null): void {
        showMessage({
            ...savedMessage(t, newEmail, locale),
            stays: newEmail !== null,
        });
        form.reset({
            ...form.getValues(),
            currentPassword: '',
            email: account.email,
        });
        router.refresh();
    }

    async function save(entry: DetailsEntry): Promise<void> {
        const answer = await answerInTime(() =>
            submitDetails({ entry, owner: account.customerId }),
        );
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            follow(answer);
        } else if (answer.emailProblem === null) {
            confirm(answer.newEmail);
        } else {
            showEmailProblem(answer.emailProblem);
        }
    }

    return (
        <FormProvider {...form}>
            <form
                aria-busy={isSubmitting}
                className={PARTS}
                method="post"
                noValidate
                onFocus={() => void loadPhoneCheck()}
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void form.handleSubmit(save)(event);
                }}
                ref={place}
            >
                <AccountPart>
                    <div>
                        <PartTitle>{t('details.title')}</PartTitle>
                        <p className={PART_TEXT}>
                            {wholeEmailWord(t('details.text'))}
                        </p>
                    </div>
                    <FieldGroup>
                        {NAMES.map(({ autoComplete, name, width }) => (
                            <FormTextField
                                {...form.register(name)}
                                autoComplete={autoComplete}
                                defaultValue={defaultValues?.[name]}
                                error={errors[name]?.message}
                                isRequired
                                key={name}
                                label={t(`details.names.${name}`)}
                                width={width}
                            />
                        ))}
                        <FormEmailField
                            {...form.register('email')}
                            autoComplete="email"
                            defaultValue={defaultValues?.email}
                            error={errors.email?.message}
                            label={wholeEmailWord(common('email'))}
                        />
                        {account.hasPassword && (
                            <FormPasswordField
                                {...form.register('currentPassword')}
                                autoComplete="current-password"
                                error={errors.currentPassword?.message}
                                hint={wholeEmailWord(
                                    t('details.currentPasswordHint'),
                                )}
                                label={t('details.currentPassword')}
                            />
                        )}
                    </FieldGroup>
                </AccountPart>
                <AccountPart>
                    <div>
                        <PartTitle>
                            {t('details.defaultAddress.title')}
                        </PartTitle>
                        <p className={PART_TEXT}>
                            {t('details.defaultAddress.text')}
                        </p>
                    </div>
                    <FieldGroup>
                        <AddressFields
                            hasSearch={hasSearch}
                            names={ADDRESS_NAMES}
                        />
                    </FieldGroup>
                </AccountPart>
                <SaveRow>
                    <Button
                        aria-disabled={isSubmitting}
                        type="submit"
                        variant="dark"
                    >
                        {t('details.save')}
                    </Button>
                </SaveRow>
            </form>
            <LeaveQuestion isTyped={isDirty} />
        </FormProvider>
    );
}
