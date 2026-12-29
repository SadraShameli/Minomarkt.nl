'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo } from 'react';
import { Controller, FormProvider, useForm } from 'react-hook-form';

import { LeaveQuestion } from '~/components/leave-question';
import { MessageType, showMessage } from '~/components/messages';
import { ArrowLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldActions,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import {
    keepDraft,
    takeDraft,
    useDraftKeeper,
} from '~/features/account/form-draft';
import { askBeforeLeaving, letGo } from '~/lib/leaving';
import { Parameter } from '~/lib/parameters';
import {
    afterPhoneCheck,
    isPhoneSoFar,
    loadPhoneCheck,
} from '~/lib/phone-check';

import { submitAddress } from './actions';
import { AddressFields } from './address-fields';
import { expectFocus, FocusOpenedTitle } from './opened-title';
import {
    AddressEntry,
    type AddressText,
    checkedAddress,
    entryOf,
} from './schema';
import {
    ADDRESSES,
    openAddresses,
    useAddressChange,
} from './use-address-change';

const TITLE_ID = 'address-form-title';

const NAMES: readonly AddressText[] = [
    'address_name',
    'first_name',
    'last_name',
    'phone',
    'company',
    'postal_code',
    'address_2',
    'address_1',
    'city',
];

const REQUIRED: readonly AddressText[] = [
    'postal_code',
    'address_2',
    'address_1',
    'city',
];

interface AddressFormProps {
    readonly address: MedusaAddress | null;
    readonly hasSearch: boolean;
    readonly owner: Id;
}

function goBack(event: { readonly preventDefault: () => void }): void {
    event.preventDefault();
    askBeforeLeaving(ADDRESSES, () => {
        expectFocus();
        openAddresses();
    });
}

export function AddressForm({ address, hasSearch, owner }: AddressFormProps) {
    const signIn = useTranslations('signIn');
    const t = useTranslations('account');
    const schema = useMemo(
        () => checkedAddress({ account: t, signIn }, isPhoneSoFar),
        [signIn, t],
    );
    const form = useForm<AddressEntry>({
        defaultValues: entryOf(address),
        resolver: afterPhoneCheck(zodResolver(schema)),
    });
    const id = address?.id ?? null;
    const question =
        id === null ? `${Parameter.Add}=1` : `${Parameter.Edit}=${id}`;
    const draftOwner = {
        address: `${ADDRESSES}?${question}`,
        customerId: owner,
    };

    const keepEntry = (): void => keepDraft(draftOwner, form.getValues());
    const place = useDraftKeeper(keepEntry);

    const takeEarlier = useEffectEvent(() => {
        const draft = AddressEntry.safeParse(takeDraft(draftOwner));
        if (draft.success) {
            form.reset(draft.data, { keepDefaultValues: true });
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    const { change, isBusy } = useAddressChange({
        ask: submitAddress,
        name: 'save-address',
        onDone: () => {
            letGo();
            showMessage({
                kind: MessageType.Success,
                text: t('addresses.saved'),
            });
        },
        onRenewed: () => {
            expectFocus();
            openAddresses();
        },
        onSignedOut: keepEntry,
        owner,
    });

    return (
        <AccountPart>
            <div>
                <ArrowLink
                    className="mb-1 desktop:mb-2"
                    isBack
                    link={{ title: t('addresses.back'), url: ADDRESSES }}
                    onNavigate={goBack}
                    scroll={false}
                />
                <PartTitle
                    className="scroll-mt-below-97-112 outline-none"
                    id={TITLE_ID}
                    tabIndex={-1}
                >
                    {address === null
                        ? t('addresses.add')
                        : t('addresses.editTitle')}
                </PartTitle>
                <FocusOpenedTitle titleId={TITLE_ID} />
            </div>
            <FormProvider {...form}>
                <form
                    aria-busy={isBusy}
                    aria-labelledby={TITLE_ID}
                    method="post"
                    noValidate
                    onFocus={() => void loadPhoneCheck()}
                    onSubmit={(event) => {
                        event.preventDefault();
                        void form.handleSubmit((entry) => {
                            change({ entry, id, owner });
                        })(event);
                    }}
                    ref={place}
                >
                    <FieldGroup>
                        <AddressFields
                            hasSearch={hasSearch}
                            names={NAMES}
                            requiredNames={REQUIRED}
                        />
                        <Controller
                            control={form.control}
                            name="is_default_shipping"
                            render={({ field: { onChange, value } }) => (
                                <Field orientation="horizontal" width="wide">
                                    <Checkbox
                                        aria-label={t('addresses.useAsDefault')}
                                        checked={value}
                                        onCheckedChange={onChange}
                                    />
                                    <FieldLabel>
                                        {t('addresses.useAsDefault')}
                                    </FieldLabel>
                                </Field>
                            )}
                        />
                        <FieldActions>
                            <ButtonLink
                                href={ADDRESSES}
                                onNavigate={goBack}
                                scroll={false}
                                size="link"
                                variant="link"
                            >
                                <span className="link-line">
                                    {t('addresses.cancel')}
                                </span>
                            </ButtonLink>
                            <Button
                                aria-disabled={isBusy}
                                type="submit"
                                variant="dark"
                            >
                                {address === null
                                    ? t('addresses.save')
                                    : t('addresses.saveChanges')}
                            </Button>
                        </FieldActions>
                    </FieldGroup>
                </form>
            </FormProvider>
            <LeaveQuestion hasOwnSearch isTyped={form.formState.isDirty} />
        </AccountPart>
    );
}
