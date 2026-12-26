'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useRouter } from 'next/navigation';
import {
    type ReactNode,
    useEffect,
    useRef,
    useState,
    useTransition,
} from 'react';
import { flushSync } from 'react-dom';

import { MessageType, showMessage } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';
import { useBackCloses } from '~/lib/use-back-closes';

import {
    ANOTHER_CUSTOMER_TEXT,
    type AnotherCustomer,
    isAnotherCustomer,
} from '../form-answer';
import { PART_TEXT, PART_TITLE } from '../frame/account-part';
import { EMPTY_ACTION, EmptyLook } from '../frame/empty-look';
import { SignOutOnPhone } from '../frame/sign-out';
import { submitDefaultAddress, submitRemovedAddress } from './actions';
import { AddressCard } from './address-card';
import { AddressForm } from './address-form';
import { ADDRESS_BOOK, type OpenForm } from './address-place';

const WHY = 'Bewaar meerdere adressen om sneller af te rekenen.';

interface AddressBookProps {
    readonly addresses: readonly MedusaAddress[];
    readonly customerId: Id;
    readonly emptyPicture: ReactNode;
    readonly startForm: OpenForm | null;
}

interface AddressChange {
    readonly kind: MessageType;
    readonly text: string;
    readonly work: () => Promise<AnotherCustomer | Received | Refusal>;
}

export function AddressBook({
    addresses,
    customerId,
    emptyPicture,
    startForm,
}: AddressBookProps) {
    const router = useRouter();
    const place = useRef<HTMLDivElement>(null);
    const [form, setForm] = useState(startForm);
    const [isBusy, startChange] = useTransition();

    useEffect(() => {
        window.history.replaceState(window.history.state, '', ADDRESS_BOOK);
    }, []);

    const close = (): void => {
        flushSync(() => setForm(null));
        place.current?.querySelector('h2')?.focus();
    };
    useBackCloses(form !== null, close);

    const change = ({ kind, text, work }: AddressChange): void => {
        if (isBusy) {
            return;
        }
        startChange(async () => {
            const answer = await answerInTime(work);
            if (typeof answer === 'string') {
                showMessage({ kind: 'error', text: answer });
            } else if (isAnotherCustomer(answer)) {
                showMessage({ kind: 'error', text: ANOTHER_CUSTOMER_TEXT });
            } else if (!isProblem(answer)) {
                showMessage({ kind, text });
                router.refresh();
            } else if (answer.code === ProblemCode.NotAllowed) {
                window.location.assign(ADDRESS_BOOK);
            } else {
                showMessage({ kind: 'error', text: GENERAL_FAULT });
            }
        });
    };

    const edited = addresses.find(({ id }) => id === form?.addressId) ?? null;
    if (form !== null && (form.addressId === null || edited !== null)) {
        return (
            <AddressForm
                address={edited}
                customerId={customerId}
                onClose={close}
                onSaved={() => {
                    close();
                    showMessage({
                        kind: MessageType.Success,
                        text: 'Adres opgeslagen.',
                    });
                    router.refresh();
                }}
            />
        );
    }

    const add = (): void => setForm({ addressId: null });

    return (
        <div ref={place}>
            {addresses.length === 0 ? (
                <EmptyLook
                    action={
                        <Button
                            className={EMPTY_ACTION}
                            onClick={add}
                            variant="dark"
                        >
                            Nieuw adres
                        </Button>
                    }
                    picture={emptyPicture}
                    text={WHY}
                    title="Nog geen adressen"
                />
            ) : (
                <>
                    <div className="mb-4 grid gap-4 desktop:mb-8 desktop:flex desktop:items-center desktop:justify-between desktop:gap-6">
                        <div>
                            <h2
                                className={PART_TITLE}
                                tabIndex={-1}
                            >
                                Mijn adressen
                            </h2>
                            <p className={PART_TEXT}>{WHY}</p>
                        </div>
                        <Button onClick={add} variant="dark">
                            Nieuw adres
                        </Button>
                    </div>
                    <ul className="grid gap-[11px] desktop:grid-cols-2 desktop:gap-5">
                        {addresses.map((address) => {
                            const one = { addressId: address.id, customerId };
                            return (
                                <AddressCard
                                    address={address}
                                    isBusy={isBusy}
                                    key={address.id}
                                    onEdit={() =>
                                        setForm({ addressId: address.id })
                                    }
                                    onMakeDefault={() =>
                                        change({
                                            kind: MessageType.Success,
                                            text: 'Standaardadres bijgewerkt.',
                                            work: () =>
                                                submitDefaultAddress(one),
                                        })
                                    }
                                    onRemove={() =>
                                        change({
                                            kind: MessageType.Info,
                                            text: 'Adres verwijderd.',
                                            work: () =>
                                                submitRemovedAddress(one),
                                        })
                                    }
                                />
                            );
                        })}
                    </ul>
                </>
            )}
            <SignOutOnPhone />
        </div>
    );
}
