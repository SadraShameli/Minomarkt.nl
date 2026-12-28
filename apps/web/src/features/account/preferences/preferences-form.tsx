'use client';

import type { Account } from '@minomarkt/shared/shapes/account';
import { NewsletterChange } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { LeaveQuestion } from '~/components/leave-question';
import { showMessage } from '~/components/messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import { Button } from '~/components/ui/button';
import { PARTS, SaveRow } from '~/features/account/account-part';
import type { AccountTexts } from '~/features/account/account-texts';
import {
    keepDraft,
    takeDraft,
    useDraftKeeper,
} from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { useOwnChange } from '~/features/account/use-own-change';
import { queryKeys } from '~/lib/query/query-keys';

import { type SavedPreferences, submitPreferences } from './actions';
import { Messages } from './messages';
import { PickupTime } from './pickup-time';
import {
    changesBetween,
    type Preferences,
    PreferencesDraft,
    preferencesOf,
} from './schema';

interface Message extends PassedMessage {
    readonly stays?: boolean;
}

function resultMessage(
    t: AccountTexts,
    change: NewsletterChange | null,
): Message {
    switch (change) {
        case NewsletterChange.Busy: {
            return {
                kind: 'info',
                stays: true,
                text: t('preferences.savedNewsletterBusy'),
            };
        }
        case NewsletterChange.Failed: {
            return {
                kind: 'error',
                text: t('preferences.savedNewsletterFailed'),
            };
        }
        case NewsletterChange.Invited: {
            return {
                kind: 'info',
                stays: true,
                text: wholeEmailWord(t('preferences.savedNewsletterInvited')),
            };
        }
        case NewsletterChange.On:
        case null: {
            return { kind: 'success', text: t('preferences.saved') };
        }
    }
}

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
    const t = useTranslations('account');
    const stored = useMemo(() => preferencesOf(account), [account]);
    const { control, getValues, reset, setValue } = useForm<Preferences>({
        defaultValues: stored,
    });
    const [newsletter, reminder, reviewRequest, pickupTime] = useWatch({
        control,
        name: ['newsletter', 'reminder', 'reviewRequest', 'pickupTime'],
    });
    const draftOwner = {
        address: accountAddress(AccountSection.Preferences),
        customerId,
    };

    function keepChanges(): void {
        const { pickupTime: time, ...messages } = changesBetween(
            stored,
            getValues(),
        );
        keepDraft(draftOwner, {
            ...messages,
            ...(time !== undefined && { pickupTime: time ?? NO_TIME }),
        });
    }

    const place = useDraftKeeper(keepChanges);

    const takeEarlier = useEffectEvent(() => {
        const kept = takeDraft(draftOwner);
        const draft = PreferencesDraft.safeParse(
            kept && {
                ...kept,
                ...(kept.pickupTime === NO_TIME && { pickupTime: null }),
            },
        );
        if (draft.success) {
            reset({ ...getValues(), ...draft.data });
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    const showStored = useEffectEvent((before: Preferences) => {
        const typed = changesBetween(before, getValues());
        reset({ ...stored, ...typed });
    });
    const known = useRef(stored);

    useEffect(() => {
        showStored(known.current);
        known.current = stored;
    }, [stored]);

    const { change, isBusy } = useOwnChange({
        ask: submitPreferences,
        name: 'preferences',
        onDone: ({ newsletterChange, saved }: SavedPreferences) => {
            reset(saved);
            showMessage(resultMessage(t, newsletterChange));
        },
        onSignedOut: keepChanges,
        owner: customerId,
        touches: [queryKeys.account(customerId)],
    });

    function save(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        change({
            changes: changesBetween(stored, getValues()),
            owner: customerId,
        });
    }

    const chosen = { newsletter, pickupTime, reminder, reviewRequest };
    const isTyped = Object.keys(changesBetween(stored, chosen)).length > 0;

    return (
        <>
            <form
                aria-busy={isBusy}
                className={PARTS}
                method="post"
                noValidate
                onSubmit={save}
                ref={place}
            >
                <Messages
                    choices={{ newsletter, reminder, reviewRequest }}
                    isNewsletterOn={isNewsletterOn}
                    onChoose={(name, isOn) => setValue(name, isOn)}
                />
                <PickupTime
                    chosen={pickupTime}
                    onChoose={(time) => setValue('pickupTime', time)}
                    slotMinutes={slotMinutes}
                    times={pickupTimes}
                />
                <SaveRow>
                    <Button
                        aria-disabled={isBusy}
                        type="submit"
                        variant="dark"
                    >
                        {t('preferences.save')}
                    </Button>
                </SaveRow>
            </form>
            <LeaveQuestion isTyped={isTyped} />
        </>
    );
}
