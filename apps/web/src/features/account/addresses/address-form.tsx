'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useEffectEvent } from 'react';
import { Controller, FormProvider, useForm } from 'react-hook-form';

import { Icon, IconName } from '~/components/icons';
import { MessageType, showMessage } from '~/components/messages';
import { ArrowLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Alert, AlertContent } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldActions,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import { keepDraft, takeDraft } from '~/features/account/form-draft';
import { NativeCheckbox } from '~/features/account/frame/native-checkbox';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import {
    type AddressFormState,
    submitAddress,
    submitAddressWithoutScripts,
} from './actions';
import { AddressFields } from './address-fields';
import { ADDRESS_SAVED, AddressResult } from './answers';
import { expectFocus, FocusOpenedTitle } from './opened-title';
import {
    AddressEntry,
    type AddressText,
    CheckedAddress,
    entryOf,
} from './schema';
import { useAddressChange } from './use-address-change';

const TITLE_ID = 'address-form-title';
const ADDRESSES = accountAddress(AccountSection.Addresses);
const NOTHING_SENT: AddressFormState = { answer: null, entry: null };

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

export function AddressForm({ address, hasSearch, owner }: AddressFormProps) {
    const router = useRouter();
    const [earlier, submitAction] = useActionState(
        submitAddressWithoutScripts,
        NOTHING_SENT,
    );
    const { change, isBusy } = useAddressChange();
    const form = useForm<AddressEntry>({
        defaultValues: earlier.entry ?? entryOf(address),
        resolver: zodResolver(CheckedAddress),
    });
    const id = address?.id ?? null;
    const draftOwner = {
        address: `${ADDRESSES}?${id === null ? 'add=1' : `edit=${id}`}`,
        customerId: owner,
    };
    const earlierFaults =
        earlier.answer?.result === AddressResult.Faults &&
        !form.formState.isSubmitted
            ? earlier.answer.texts
            : {};

    const takeEarlier = useEffectEvent(() => {
        const draft = AddressEntry.safeParse(takeDraft(draftOwner));
        if (draft.success) {
            form.reset(draft.data, { keepDefaultValues: true });
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    async function save(entry: AddressEntry): Promise<void> {
        const answer = await change({
            ask: () => submitAddress({ entry, id, owner }),
            onDone: () => {
                showMessage({
                    kind: MessageType.Success,
                    text: ADDRESS_SAVED,
                });
                expectFocus();
                router.push(ADDRESSES, { scroll: false });
                router.refresh();
            },
            onSignedOut: () => {
                keepDraft(draftOwner, form.getValues());
            },
        });
        if (answer?.result === AddressResult.Faults) {
            for (const name of NAMES.toReversed()) {
                const message = answer.texts[name];
                if (message !== undefined) {
                    form.setError(name, { message }, { shouldFocus: true });
                }
            }
        }
    }

    return (
        <AccountPart>
            <div>
                <ArrowLink
                    className="mb-1 desktop:mb-2"
                    isBack
                    link={{ title: 'Terug naar adressen', url: ADDRESSES }}
                    onNavigate={expectFocus}
                    scroll={false}
                />
                <PartTitle
                    className="scroll-mt-below-112 outline-none"
                    id={TITLE_ID}
                    tabIndex={-1}
                >
                    {address === null ? 'Nieuw adres' : 'Adres bewerken'}
                </PartTitle>
                <FocusOpenedTitle titleId={TITLE_ID} />
            </div>
            <FormProvider {...form}>
                <form
                    action={submitAction}
                    aria-busy={isBusy}
                    aria-labelledby={TITLE_ID}
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        void form.handleSubmit(save)(event);
                    }}
                >
                    <input name="id" type="hidden" value={id ?? ''} />
                    <input name="owner" type="hidden" value={owner} />
                    <FieldGroup>
                        {earlier.answer?.result === AddressResult.Refused && (
                            <Alert
                                className="col-span-full"
                                variant="destructive"
                            >
                                <Icon name={IconName.Alert} />
                                <AlertContent>{GENERAL_FAULT}</AlertContent>
                            </Alert>
                        )}
                        <AddressFields
                            faults={earlierFaults}
                            hasSearch={hasSearch}
                            names={NAMES}
                            requiredNames={REQUIRED}
                        />
                        <NativeCheckbox
                            isChecked={
                                form.formState.defaultValues
                                    ?.is_default_shipping ?? false
                            }
                            name="is_default_shipping"
                        >
                            Gebruik als standaardadres
                        </NativeCheckbox>
                        <Controller
                            control={form.control}
                            name="is_default_shipping"
                            render={({ field: { onChange, value } }) => (
                                <Field
                                    className="noscript:hidden"
                                    orientation="horizontal"
                                    width="wide"
                                >
                                    <Checkbox
                                        checked={value}
                                        onCheckedChange={onChange}
                                    />
                                    <FieldLabel>
                                        Gebruik als standaardadres
                                    </FieldLabel>
                                </Field>
                            )}
                        />
                        <FieldActions>
                            <ButtonLink
                                href={ADDRESSES}
                                onNavigate={expectFocus}
                                scroll={false}
                                size="link"
                                variant="link"
                            >
                                <span className="link-line">Annuleren</span>
                            </ButtonLink>
                            <Button
                                aria-disabled={isBusy}
                                type="submit"
                                variant="dark"
                            >
                                {address === null
                                    ? 'Adres opslaan'
                                    : 'Wijzigingen opslaan'}
                            </Button>
                        </FieldActions>
                    </FieldGroup>
                </form>
            </FormProvider>
        </AccountPart>
    );
}
