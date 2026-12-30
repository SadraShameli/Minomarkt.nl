'use server';

import { isPhone } from '@minomarkt/shared/phone';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    ClaimedOrders,
    DetailsInput,
} from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import {
    ActionInput,
    Id,
    type Received,
} from '@minomarkt/shared/shapes/basics';
import {
    type OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import {
    type PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';
import { ChangePasswordInput } from '@minomarkt/shared/shapes/sign-in';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';
import {
    checkedDetails,
    DetailsEntry,
    isSameEmail,
} from '~/features/account/details/schema';
import { clearLinkCode } from '~/features/account/link/link-cookie';
import { forgetCart } from '~/features/cart/server/cart-cookie';
import { forOwner } from '~/server/owner-of-page';
import { clearSession, readSession } from '~/server/session';
import {
    addAddress,
    askEmailChange,
    askPrivacy,
    changeAddress,
    changePassword,
    claimOrders,
    disconnectGoogle,
    endCustomerSession,
    readAddresses,
    saveAllergens,
    saveDetails,
} from '~/server/shop';

import { readAccountOf, refusalForOther } from './own';
import { keepSession } from './start-session';

const SentDetails = z.object({ entry: DetailsEntry, owner: Id });

const WRONG_DETAILS: Refusal = {
    code: ProblemCode.DetailsMissing,
    values: { fields: [] },
};

export interface SavedDetails {
    readonly emailProblem: Refusal | null;
    readonly newEmail: string | null;
}

async function saveDefaultAddress(
    { address_1, address_2, city, company, phone, postal_code }: DetailsEntry,
    { firstName, lastName }: DetailsInput,
): Promise<object | Refusal | null> {
    const parts = {
        address_1,
        address_2,
        city,
        company,
        phone,
        postal_code,
    };
    if (Object.values(parts).every((part) => part === '')) {
        return null;
    }
    const known = await readAddresses();
    if (isProblem(known)) {
        return known;
    }
    const stored = known.addresses.find(
        ({ is_default_shipping: isDefault }) => isDefault,
    );
    return stored
        ? changeAddress(stored.id, parts)
        : addAddress({
              ...parts,
              address_name: '',
              country_code: 'nl',
              first_name: firstName,
              is_default_shipping: true,
              last_name: lastName,
          });
}

export async function submitDetails(
    sent: z.infer<typeof SentDetails>,
): Promise<Refusal | SavedDetails> {
    const parsed = SentDetails.safeParse(sent);
    if (!parsed.success) {
        return WRONG_DETAILS;
    }
    const account = await readAccountOf(parsed.data.owner);
    if (isProblem(account)) {
        return account;
    }
    const [accountTexts, common, signIn] = await Promise.all([
        getTranslations('account'),
        getTranslations('common'),
        getTranslations('signIn'),
    ]);
    const checked = checkedDetails(
        { account: accountTexts, common, signIn },
        account,
        isPhone,
    ).safeParse(parsed.data.entry);
    if (!checked.success) {
        return { emailProblem: WRONG_DETAILS, newEmail: null };
    }
    const { currentPassword, displayName, email, firstName, lastName } =
        checked.data;
    const names = { displayName, firstName, lastName };
    const saved = await saveDetails(names);
    if (isProblem(saved)) {
        return saved;
    }
    const address = await saveDefaultAddress(checked.data, names);
    if (address !== null && isProblem(address)) {
        return address;
    }
    if (isSameEmail(email, account.email)) {
        return { emailProblem: null, newEmail: null };
    }
    const asked = await askEmailChange({
        currentPassword: currentPassword || null,
        email,
    });
    return {
        emailProblem: isProblem(asked) ? asked : null,
        newEmail: email,
    };
}

export async function submitPasswordChange(
    entry: ChangePasswordInput,
    owner: Id,
): Promise<Received | Refusal> {
    const input = ChangePasswordInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.WrongPassword, values: {} };
    }
    const answer = await forOwner(owner, () => changePassword(input.data));
    if (isProblem(answer)) {
        return answer;
    }
    await keepSession(answer);
    return { received: true };
}

export async function submitGoogleEnd(owner: Id): Promise<Received | Refusal> {
    return forOwner(owner, disconnectGoogle);
}

export async function submitAllergens(
    wish: SaveAllergensInput,
    owner: Id,
): Promise<OwnAllergens | Refusal> {
    const input = SaveAllergensInput.safeParse(wish);
    if (!input.success) {
        return { code: ProblemCode.DetailsMissing, values: { fields: [] } };
    }
    return forOwner(owner, () => saveAllergens(input.data));
}

export async function submitClaim(
    claim: ActionInput,
    owner: Id,
): Promise<ClaimedOrders | Refusal> {
    const input = ActionInput.safeParse(claim);
    if (!input.success) {
        return { code: ProblemCode.Busy, values: {} };
    }
    return forOwner(owner, () => claimOrders(input.data));
}

export async function submitPrivacy(
    asked: PrivacyInput,
    owner: Id,
): Promise<PrivacyAsked | Refusal> {
    const input = PrivacyInput.safeParse(asked);
    if (!input.success) {
        return { code: ProblemCode.NotFound, values: {} };
    }
    const answer = await forOwner(owner, () => askPrivacy(input.data));
    if (isProblem(answer) && answer.code === ProblemCode.ChangedMeanwhile) {
        const t = await getTranslations('problems.account');
        await passMessages(
            [{ kind: 'error', text: t('otherCustomer') }],
            PassedFor.NextPage,
        );
    }
    return answer;
}

export async function endSession(
    owner: Id | null,
): Promise<Received | Refusal> {
    const refusal = await refusalForOther(owner);
    if (refusal?.code === ProblemCode.ChangedMeanwhile) {
        const t = await getTranslations('account.frame');
        await passMessages(
            [{ kind: 'info', text: t('alreadySignedOut') }],
            PassedFor.NextVisit,
        );
        return refusal;
    }
    if ((await readSession()) !== null) {
        await endCustomerSession();
    }
    await clearSession();
    await clearLinkCode();
    await forgetCart();
    return { received: true };
}
