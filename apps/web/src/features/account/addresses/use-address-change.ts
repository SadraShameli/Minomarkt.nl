'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import { useRef, useState } from 'react';

import { showFault, useRefusal } from '~/features/account/details/use-refusal';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';
import { holdPress } from '~/lib/press-guard';

interface AddressChange {
    readonly ask: () => Promise<Received | Refusal>;
    readonly onDone: () => void;
    readonly onSignedOut?: () => void;
}

export function useAddressChange() {
    const followRefusal = useRefusal();
    const router = useRouter();
    const isAsking = useRef(false);
    const [isBusy, setIsBusy] = useState(false);

    async function change({
        ask,
        onDone,
        onSignedOut,
    }: AddressChange): Promise<void> {
        if (isAsking.current) {
            return;
        }
        isAsking.current = true;
        setIsBusy(true);
        const restPress = holdPress();
        const answer = await answerInTime(ask);
        isAsking.current = false;
        setIsBusy(false);
        restPress();
        if (typeof answer === 'string') {
            showFault(answer);
            return;
        }
        if (!isProblem(answer)) {
            onDone();
            return;
        }
        if (answer.code === ProblemCode.NotAllowed) {
            onSignedOut?.();
        }
        followRefusal(answer);
        if (answer.code === ProblemCode.ChangedMeanwhile) {
            router.push(accountAddress(AccountSection.Addresses));
            router.refresh();
        }
    }

    return { change, isBusy };
}
