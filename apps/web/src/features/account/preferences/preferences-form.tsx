'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { NewsletterChange } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useState,
    useTransition,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { LeaveQuestion } from '~/components/leave-question';
import { showMessage } from '~/components/messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import { Button } from '~/components/ui/button';
import { PARTS, SaveRow } from '~/features/account/account-part';
import type { AccountTexts } from '~/features/account/account-texts';
import { showFault, useRefusal } from '~/features/account/details/use-refusal';
import {
    keepDraft,
    takeDraft,
    useDraftKeeper,
} from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';

import { submitPreferences } from './actions';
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
    const followRefusal = useRefusal();
    const router = useRouter();
    const [stored, setStored] = useState(() => preferencesOf(account));
    const { control, getValues, reset, setValue } = useForm<Preferences>({
        defaultValues: stored,
    });
    const [newsletter, reminder, reviewRequest, pickupTime] = useWatch({
        control,
        name: ['newsletter', 'reminder', 'reviewRequest', 'pickupTime'],
    });
    const [isSaving, startSaving] = useTransition();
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

    async function send(): Promise<void> {
        const changes = changesBetween(stored, getValues());
        const answer = await answerInTime(() =>
            submitPreferences({ changes, owner: customerId }),
        );
        if (typeof answer === 'string') {
            showFault(answer);
            return;
        }
        if (!isProblem(answer)) {
            setStored(answer.saved);
            reset(answer.saved);
            showMessage(resultMessage(t, answer.newsletterChange));
            router.refresh();
            return;
        }
        if (answer.code === ProblemCode.NotAllowed) {
            keepChanges();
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

    const chosen = { newsletter, pickupTime, reminder, reviewRequest };
    const isTyped = Object.keys(changesBetween(stored, chosen)).length > 0;

    return (
        <>
            <form
                aria-busy={isSaving}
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
                        aria-disabled={isSaving}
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
