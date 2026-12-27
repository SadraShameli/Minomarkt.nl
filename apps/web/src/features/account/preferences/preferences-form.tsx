'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useRouter } from 'next/navigation';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useState,
    useTransition,
} from 'react';

import { showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { PARTS, SaveRow } from '~/features/account/account-part';
import {
    followRefusal,
    showFault,
} from '~/features/account/details/follow-refusal';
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
        if (!isProblem(answer)) {
            setStored(answer.saved);
            setChosen(answer.saved);
            showMessage(resultMessage(answer.newsletterChange));
            router.refresh();
            return;
        }
        if (answer.code === ProblemCode.NotAllowed) {
            const { pickupTime, ...messages } = changes;
            keepDraft(draftOwner, {
                ...messages,
                ...(pickupTime !== undefined && {
                    pickupTime: pickupTime ?? NO_TIME,
                }),
            });
        }
        followRefusal(answer);
        if (answer.code === ProblemCode.ChangedMeanwhile) {
            router.refresh();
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
            aria-busy={isSaving}
            className={PARTS}
            method="post"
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
