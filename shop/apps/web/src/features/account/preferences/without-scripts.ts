'use server';

import type { Id } from '@minomarkt/shared/shapes/basics';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';

import { AddressResult, OTHER_CUSTOMER } from '../addresses/answers';
import { readText } from '../form-text';
import { faultMessage } from '../frame/refusal-message';
import { accountAddress, AccountSection } from '../frame/sections';
import { type PreferencesAnswer, submitPreferences } from './actions';
import { resultMessage } from './result-message';

function messagesOf(answer: PreferencesAnswer): PassedMessage[] {
    switch (answer.result) {
        case AddressResult.Done:
            return [resultMessage(answer.newsletterChange)];
        case AddressResult.OtherCustomer:
            return [faultMessage(OTHER_CUSTOMER)];
        case AddressResult.Refused:
            return [faultMessage()];
        case AddressResult.SignedOut:
            return [];
    }
}

export async function preferencesWithoutScripts(
    {
        isNewsletterOn,
        owner,
    }: {
        readonly isNewsletterOn: boolean;
        readonly owner: Id;
    },
    data: FormData,
): Promise<void> {
    const answer = await submitPreferences({
        changes: {
            pickupTime: readText(data, 'pickupTime') || null,
            reminder: data.has('reminder'),
            reviewRequest: data.has('reviewRequest'),
            ...(isNewsletterOn && { newsletter: data.has('newsletter') }),
        },
        owner,
    });
    await goWithMessages(
        accountAddress(AccountSection.Preferences),
        messagesOf(answer),
    );
}
