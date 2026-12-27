import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    GoogleFinishInput,
    GooglePurpose,
} from '@minomarkt/shared/shapes/sign-in';
import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { returnAddress } from '~/features/account/frame/sections';
import {
    connectedAddress,
    refusedAddress,
} from '~/features/account/google/google-return';
import { takeGoogleStart } from '~/features/account/google/state-cookie';
import { writeLinkCode } from '~/features/account/link/link-cookie';
import { PASSWORD_ADDRESS_AFTER_CONFIRMING } from '~/features/account/password/undone';
import { startSession } from '~/features/account/server/start-session';
import { finishGoogle } from '~/server/shop';

const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

async function finish(parameters: URLSearchParams): Promise<string> {
    const start = await takeGoogleStart();
    const returned = GoogleFinishInput.safeParse(
        Object.fromEntries(parameters),
    );
    if (
        start === null ||
        !returned.success ||
        returned.data.state !== start.state
    ) {
        return refusedAddress(ProblemCode.SignInFailed, start);
    }
    const answer = await finishGoogle(returned.data);
    if (isProblem(answer)) {
        return refusedAddress(answer.code, start);
    }
    if (answer.purpose === GooglePurpose.Connect) {
        return connectedAddress();
    }
    await startSession(answer);
    if (answer.passwordCode !== null) {
        await writeLinkCode(answer.passwordCode);
        return PASSWORD_ADDRESS_AFTER_CONFIRMING;
    }
    return returnAddress(answer.returnTo);
}

export async function GET({ nextUrl }: NextRequest): Promise<NextResponse> {
    const address = await finish(nextUrl.searchParams);
    return NextResponse.redirect(new URL(address, environment.SITE_ADDRESS), {
        headers: PRIVATE_HEADERS,
        status: 303,
    });
}
