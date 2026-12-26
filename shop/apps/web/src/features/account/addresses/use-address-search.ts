import { ProblemCode } from '@minomarkt/shared/problems';
import type { FoundAddress } from '@minomarkt/shared/shapes/addresses';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';

import { searchAddress } from './actions';
import { isPostcode } from './schema';
import { splitNumber } from './street-number';

const TYPING_PAUSE_MS = 500;
const NO_NUMBER = 'Huisnummer ontbreekt.';
const NOT_WORKING =
    accountProblemText(
        { code: ProblemCode.PostcodeUnavailable, values: {} },
        AccountMoment.SignIn,
    ) ?? GENERAL_FAULT;

interface AddressSearch {
    readonly isChanged: boolean;
    readonly number: string;
    readonly onFound: (address: FoundAddress) => void;
    readonly postcode: string;
}

async function ask(
    postcode: string,
    number: string,
): Promise<FoundAddress | string> {
    const parts = splitNumber(number);
    if (parts === null) {
        return NO_NUMBER;
    }
    try {
        const answer = await searchAddress({ ...parts, postcode });
        if (!isProblem(answer)) {
            return answer;
        }
        return answer.code === ProblemCode.TooManyAttempts
            ? NOT_WORKING
            : (accountProblemText(answer, AccountMoment.SignIn) ??
                  NOT_WORKING);
    } catch (error) {
        reportError(error);
        return NOT_WORKING;
    }
}

export function useAddressSearch({
    isChanged,
    number,
    onFound,
    postcode,
}: AddressSearch): string | null {
    const asked = useRef('');
    const [problem, setProblem] = useState<string | null>(null);
    const canAsk = isChanged && isPostcode(postcode) && number.trim() !== '';

    const search = useEffectEvent(async (question: string) => {
        const answer = await ask(postcode, number);
        if (asked.current !== question) {
            return;
        }
        if (typeof answer === 'string') {
            setProblem(answer);
            return;
        }
        setProblem(null);
        onFound(answer);
    });

    useEffect(() => {
        const question = `${postcode} ${number}`;
        if (!canAsk || asked.current === question) {
            return undefined;
        }
        const clock = window.setTimeout(() => {
            asked.current = question;
            void search(question);
        }, TYPING_PAUSE_MS);
        return () => window.clearTimeout(clock);
    }, [canAsk, number, postcode]);

    return problem;
}
