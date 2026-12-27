'use client';

import type { Account } from '@minomarkt/shared/shapes/account';
import { useRouter } from 'next/navigation';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useState,
    useTransition,
} from 'react';

import { showMessage } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { PARTS, SaveRow } from '~/features/account/account-part';
import {
    AddressResult,
    OTHER_CUSTOMER,
} from '~/features/account/addresses/answers';
import { showFault } from '~/features/account/details/follow-refusal';
import { keepDraft, takeDraft } from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { answerInTime } from '~/lib/answer-in-time';

import { submitPreferences } from './actions';
import { Messages } from './messages';
import { PickupTime } from './pickup-time';
import { resultMessage } from './result-message';
import {
    changesBetween,
    type Preferences,
    PreferencesDraft,
    preferencesOf,
} from './schema';
import { preferencesWithoutScripts } from './without-scripts';

const NO_TIME = '';

interface PreferencesFormProps {
    readonly account: Pick<
        Account,
        'customerId' | 'messages' | 'pickupTime' | 'pickupTimes'
    >;
    readonly isNewsletterOn: boolean;
    readonly slotMinutes: number;
}

export function PreferencesForm({
    account,
    isNewsletterOn,
    slotMinutes,
}: PreferencesFormProps) {
    const { customerId, pickupTimes } = account;
    const router = useRouter();
    const [stored, setStored] = useState(() => preferencesOf(account));
    const [chosen, setChosen] = useState(stored);
    const [isSaving, startSaving] = useTransition();
    const draftOwner = {
        address: accountAddress(AccountSection.Preferences),
        customerId,
    };

    function choose(choice: Partial<Preferences>): void {
        setChosen((before) => ({ ...before, ...choice }));
    }

    const takeEarlier = useEffectEvent(() => {
        const kept = takeDraft(draftOwner);
        const draft = PreferencesDraft.safeParse(
            kept && {
                ...kept,
                ...(kept.pickupTime === NO_TIME && { pickupTime: null }),
            },
        );
        if (draft.success) {
            choose(draft.data);
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    async function send(): Promise<void> {
        const changes = changesBetween(stored, chosen);
        const answer = await answerInTime(() =>
            submitPreferences({ changes, owner: customerId }),
        );
        if (typeof answer === 'string') {
            showFault(answer);
            return;
        }
        switch (answer.result) {
            case AddressResult.Done: {
                setStored(answer.saved);
                setChosen(answer.saved);
                showMessage(resultMessage(answer.newsletterChange));
                router.refresh();
                break;
            }
            case AddressResult.OtherCustomer: {
                showFault(OTHER_CUSTOMER);
                router.refresh();
                break;
            }
            case AddressResult.Refused: {
                showFault(GENERAL_FAULT);
                break;
            }
            case AddressResult.SignedOut: {
                const { pickupTime, ...messages } = changes;
                keepDraft(draftOwner, {
                    ...messages,
                    ...(pickupTime !== undefined && {
                        pickupTime: pickupTime ?? NO_TIME,
                    }),
                });
                window.location.reload();
                break;
            }
        }
    }

    function save(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isSaving) {
            startSaving(send);
        }
    }

    return (
        <form
            action={preferencesWithoutScripts.bind(null, {
                isNewsletterOn,
                owner: customerId,
            })}
            aria-busy={isSaving}
            className={PARTS}
            noValidate
            onSubmit={save}
        >
            <Messages
                choices={chosen}
                isNewsletterOn={isNewsletterOn}
                onChoose={choose}
            />
            <PickupTime
                chosen={chosen.pickupTime}
                onChoose={(pickupTime) => choose({ pickupTime })}
                slotMinutes={slotMinutes}
                times={pickupTimes}
            />
            <SaveRow>
                <Button aria-disabled={isSaving} type="submit" variant="dark">
                    Voorkeuren opslaan
                </Button>
            </SaveRow>
        </form>
    );
}
