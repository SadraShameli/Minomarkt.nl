'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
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
import {
    type SavedDetails,
    submitDetails,
} from '~/features/account/server/actions';
import { useOwnChange } from '~/features/account/use-own-change';
import {
    afterPhoneCheck,
    isPhoneSoFar,
    loadPhoneCheck,
} from '~/lib/phone-check';
import { queryKeys } from '~/lib/query/query-keys';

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
    const owner = account.customerId;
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
    const stored = useMemo(
        () => detailsOf(account, address),
        [account, address],
    );
    const form = useForm<DetailsEntry>({
        defaultValues: stored,
        resolver: afterPhoneCheck(zodResolver(schema)),
    });
    const { defaultValues, errors, isDirty } = form.formState;
    const draftOwner = {
        address: accountAddress(AccountSection.Details),
        customerId: owner,
    };

    const keepEntry = (): void => keepDraft(draftOwner, form.getValues());
    const place = useDraftKeeper(keepEntry);

    const shownDetails = useRef(stored);

    const showStored = useEffectEvent((details: DetailsEntry) => {
        if (shownDetails.current !== details && !isDirty) {
            form.reset(details);
        }
        shownDetails.current = details;
    });

    useEffect(() => {
        showStored(stored);
    }, [stored]);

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
                keepEntry();
                followRefusal(problem);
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
    }

    const { change, isBusy } = useOwnChange({
        ask: submitDetails,
        name: 'details',
        onDone: ({ emailProblem, newEmail }: SavedDetails) => {
            if (emailProblem === null) {
                confirm(newEmail);
            } else {
                showEmailProblem(emailProblem);
            }
        },
        onSignedOut: keepEntry,
        owner,
        touches: [
            queryKeys.account(owner),
            queryKeys.addresses(owner),
            queryKeys.accountOverviews(owner),
        ],
    });

    return (
        <FormProvider {...form}>
            <form
                aria-busy={isBusy}
                className={PARTS}
                method="post"
                noValidate
                onFocus={() => void loadPhoneCheck()}
                onSubmit={(event) => {
                    void form.handleSubmit((entry) => {
                        change({ entry, owner });
                    })(event);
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
                    <Button aria-disabled={isBusy} type="submit" variant="dark">
                        {t('details.save')}
                    </Button>
                </SaveRow>
            </form>
            <LeaveQuestion isTyped={isDirty} />
        </FormProvider>
    );
}
