'use server';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import type * as z from 'zod';

import { goWithMessages } from '~/components/messages/pass-messages';

import { readText } from '../form-text';
import { returnAddress } from '../frame/sections';
import { submitPassword, submitSignInLink } from './actions';
import { LinkEntry, PasswordEntry, type SignInEntry } from './schema';
import {
    needsPassword,
    NOTHING_SENT,
    signInFault,
    type SignInFault,
    type SignInState,
    SignInWay,
    WAY_FIELD,
} from './sign-in-state';

const OWN_PAGE = /^\/(?![/\\])/;

interface SignInGoal {
    readonly address: string | null;
    readonly returnTo: AccountPlace;
}

function faultOf({ issues }: z.ZodError<SignInEntry>): SignInFault | null {
    const [issue] = issues;
    return (
        issue && {
            field: issue.path[0] === 'password' ? 'password' : 'email',
            text: issue.message,
        }
    ) ?? null;
}

export async function signInWithoutScripts(
    { address, returnTo }: SignInGoal,
    _earlier: SignInState,
    data: FormData,
): Promise<SignInState> {
    const way = readText(data, WAY_FIELD);
    const typed = {
        email: readText(data, 'email'),
        password: readText(data, 'password'),
        staySignedIn: data.has('staySignedIn'),
    };
    const isPasswordShown =
        way === SignInWay.Password || way === SignInWay.ShowPassword;
    const state = { ...NOTHING_SENT, email: typed.email, isPasswordShown };
    if (way === SignInWay.ShowLink || way === SignInWay.ShowPassword) {
        return state;
    }
    const entry = (isPasswordShown ? PasswordEntry : LinkEntry).safeParse(
        typed,
    );
    if (!entry.success) {
        return { ...state, fault: faultOf(entry.error) };
    }
    const { email, password, staySignedIn } = entry.data;
    const answer = await (isPasswordShown
        ? submitPassword({ email, password, staySignedIn })
        : submitSignInLink({ email, returnTo }));
    if (isProblem(answer)) {
        return {
            ...state,
            fault: signInFault(answer),
            isPasswordShown: isPasswordShown || needsPassword(answer),
        };
    }
    return isPasswordShown
        ? goWithMessages(
              address !== null && OWN_PAGE.test(address)
                  ? address
                  : returnAddress(returnTo),
              [],
          )
        : { ...state, isSent: true };
}
