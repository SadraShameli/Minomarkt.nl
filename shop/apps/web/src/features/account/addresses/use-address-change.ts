'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { MessageType, showMessage } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { answerInTime } from '~/lib/answer-in-time';
import { holdPress } from '~/lib/press-guard';

import { type AddressAnswer, AddressResult, OTHER_CUSTOMER } from './answers';

interface AddressChange {
    readonly ask: () => Promise<AddressAnswer>;
    readonly onDone: () => void;
    readonly onSignedOut?: () => void;
}

export function useAddressChange() {
    const router = useRouter();
    const isAsking = useRef(false);
    const [isBusy, setIsBusy] = useState(false);

    function showFault(text: string): void {
        showMessage({ kind: MessageType.Error, text });
    }

    async function change({
        ask,
        onDone,
        onSignedOut,
    }: AddressChange): Promise<AddressAnswer | null> {
        if (isAsking.current) {
            return null;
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
            return null;
        }
        switch (answer.result) {
            case AddressResult.Done: {
                onDone();
                break;
            }
            case AddressResult.OtherCustomer: {
                showFault(OTHER_CUSTOMER);
                router.push(accountAddress(AccountSection.Addresses));
                router.refresh();
                break;
            }
            case AddressResult.Refused: {
                showFault(GENERAL_FAULT);
                break;
            }
            case AddressResult.SignedOut: {
                onSignedOut?.();
                window.location.reload();
                break;
            }
            case AddressResult.Faults: {
                break;
            }
        }
        return answer;
    }

    return { change, isBusy };
}
