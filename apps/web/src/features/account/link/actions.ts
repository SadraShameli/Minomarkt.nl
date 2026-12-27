'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { returnAddress } from '~/features/account/frame/sections';
import { claimedText } from '~/features/account/overview/claim-text';
import {
    PASSWORD_ADDRESS_AFTER_CONFIRMING,
    passwordAddressAfterUndo,
} from '~/features/account/password/undone';
import { startSession } from '~/features/account/server/start-session';
import { clearSession } from '~/server/session';
import {
    confirmEmailChange,
    confirmPrivacy,
    signInWithLink,
    undoEmailChange,
} from '~/server/shop';

import { clearLinkCode, readLinkCode, writeLinkCode } from './link-cookie';

export type LinkAnswer =
    Refusal | { readonly address: string } | { readonly done: string };

function resultOf({ kind, waitsForOrders }: PrivacyAsked) {
    if (kind === PrivacyKind.Copy) {
        return 'copy';
    }
    return waitsForOrders ? 'eraseLater' : 'erase';
}

async function doneText(
    result: 'addressChanged' | 'byHand' | ReturnType<typeof resultOf>,
): Promise<string> {
    return (await getTranslations('link'))(`done.${result}`);
}

async function signIn(code: string): Promise<LinkAnswer> {
    const answer = await signInWithLink({ code });
    if (isProblem(answer)) {
        return answer;
    }
    await startSession(answer);
    const { addedOrders, passwordCode, returnTo } = answer;
    if (passwordCode !== null) {
        await writeLinkCode(passwordCode);
        return { address: PASSWORD_ADDRESS_AFTER_CONFIRMING };
    }
    await clearLinkCode();
    return addedOrders > 0
        ? {
              done: claimedText(await getTranslations('account'), {
                  orders: addedOrders,
                  pendingPoints: 0,
                  points: 0,
              }),
          }
        : { address: returnAddress(returnTo) };
}

async function confirmEmail(code: string): Promise<LinkAnswer> {
    const answer = await confirmEmailChange({ code });
    if (isProblem(answer)) {
        return answer;
    }
    const { passwordCode } = answer;
    if (passwordCode !== null) {
        await clearSession();
        await writeLinkCode(passwordCode);
        return { address: PASSWORD_ADDRESS_AFTER_CONFIRMING };
    }
    await clearLinkCode();
    return { done: await doneText('addressChanged') };
}

async function undoEmail(code: string): Promise<LinkAnswer> {
    const answer = await undoEmailChange({ code });
    if (isProblem(answer)) {
        return answer;
    }
    await clearSession();
    const { passwordCode, result } = answer;
    if (result === EmailUndoResult.ByHand || passwordCode === null) {
        await clearLinkCode();
        return { done: await doneText('byHand') };
    }
    await writeLinkCode(passwordCode);
    return { address: passwordAddressAfterUndo(result) };
}

async function confirmRequest(code: string): Promise<LinkAnswer> {
    const answer = await confirmPrivacy({ code });
    if (isProblem(answer)) {
        return answer;
    }
    await clearLinkCode();
    return { done: await doneText(resultOf(answer)) };
}

export async function submitLink(kind: LinkKind): Promise<LinkAnswer> {
    const [asked, code] = [
        z.enum(LinkKind).safeParse(kind),
        await readLinkCode(),
    ];
    if (code !== null) {
        switch (asked.data) {
            case LinkKind.ClaimOrders:
            case LinkKind.SignIn: {
                return signIn(code);
            }
            case LinkKind.EmailChange: {
                return confirmEmail(code);
            }
            case LinkKind.EmailUndo: {
                return undoEmail(code);
            }
            case LinkKind.Privacy: {
                return confirmRequest(code);
            }
            default: {
                break;
            }
        }
    }
    return { code: ProblemCode.LinkUnknown, values: {} };
}
