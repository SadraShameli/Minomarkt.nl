'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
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

const BY_HAND =
    'Alle apparaten zijn uitgelogd, maar we konden je oude e-mailadres niet terugzetten. Neem contact met ons op.';
const WAITS =
    'Er loopt nog een bestelling. We verwijderen je account zodra die klaar is.';

function privacyText({ kind, waitsForOrders }: PrivacyAsked): string {
    if (kind === PrivacyKind.Copy) {
        return 'Je aanvraag is bevestigd. We mailen je zodra je kopie klaar is.';
    }
    return waitsForOrders
        ? `Je aanvraag is bevestigd. ${WAITS}`
        : 'Je aanvraag is bevestigd. We verwijderen je account en mailen je als dat klaar is.';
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
              done: claimedText({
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
    return { done: 'Je e-mailadres is gewijzigd.' };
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
        return { done: BY_HAND };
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
    return { done: privacyText(answer) };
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
