'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { AccountMoment } from '~/components/problem-text/account';
import {
    AddressResult,
    OTHER_CUSTOMER,
} from '~/features/account/addresses/answers';
import { readText } from '~/features/account/form-text';
import {
    doneMessage,
    faultMessage,
    refusalMessages,
} from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { PASSWORD_CHANGED } from '~/features/account/password/link-texts';

import {
    type DetailsFaults,
    submitDetails,
    submitGoogleEnd,
    submitPasswordChange,
} from './actions';
import { GOOGLE_DISCONNECTED, savedMessage } from './saved-text';
import { DetailsEntry, PasswordChange } from './schema';

const DETAILS = accountAddress(AccountSection.Details);

export interface DetailsState {
    readonly entry: DetailsEntry;
    readonly texts: DetailsFaults;
}

function entryFrom(data: FormData): DetailsEntry {
    return DetailsEntry.parse({
        ...Object.fromEntries(
            DetailsEntry.keyof().options.map((name) => [
                name,
                readText(data, name),
            ]),
        ),
        is_default_shipping: true,
    });
}

export async function detailsWithoutScripts(
    _earlier: DetailsState | null,
    data: FormData,
): Promise<DetailsState> {
    const entry = entryFrom(data);
    const answer = await submitDetails({
        entry,
        owner: readText(data, 'owner'),
    });
    switch (answer.result) {
        case AddressResult.Done: {
            return goWithMessages(DETAILS, [savedMessage(answer.newEmail)]);
        }
        case AddressResult.Faults: {
            return {
                entry: { ...entry, currentPassword: '' },
                texts: answer.texts,
            };
        }
        case AddressResult.OtherCustomer: {
            return goWithMessages(DETAILS, [faultMessage(OTHER_CUSTOMER)]);
        }
        case AddressResult.Refused: {
            return goWithMessages(DETAILS, [faultMessage(answer.text)]);
        }
        case AddressResult.SignedOut: {
            return goWithMessages(DETAILS, []);
        }
    }
}

async function changePassword(
    owner: Id,
    data: FormData,
): Promise<PassedMessage[]> {
    const entry = PasswordChange.safeParse({
        currentPassword: readText(data, 'currentPassword'),
        password: readText(data, 'password'),
        repeated: readText(data, 'repeated'),
    });
    if (!entry.success) {
        return [faultMessage(entry.error.issues[0]?.message)];
    }
    const { currentPassword, password } = entry.data;
    const answer = await submitPasswordChange(
        { currentPassword, password },
        owner,
    );
    return isProblem(answer)
        ? refusalMessages(
              answer,
              answer.code === ProblemCode.TooManyAttempts
                  ? AccountMoment.SignIn
                  : AccountMoment.SetPassword,
          )
        : [doneMessage(PASSWORD_CHANGED)];
}

export async function passwordChangeWithoutScripts(
    owner: Id,
    data: FormData,
): Promise<void> {
    await goWithMessages(DETAILS, await changePassword(owner, data));
}

export async function googleEndWithoutScripts(owner: Id): Promise<void> {
    const answer = await submitGoogleEnd(owner);
    await goWithMessages(
        DETAILS,
        isProblem(answer)
            ? refusalMessages(answer, AccountMoment.Google)
            : [doneMessage(GOOGLE_DISCONNECTED)],
    );
}
