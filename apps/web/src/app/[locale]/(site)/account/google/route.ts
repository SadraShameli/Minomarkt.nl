import { localizedPath } from '@minomarkt/shared/locale-path';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { GoogleFinishInput } from '@minomarkt/shared/shapes/sign-in';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { GooglePurpose } from '@minomarkt/shared/values/people';
import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { returnAddress } from '~/features/account/frame/sections';
import {
    connectedAddress,
    refusedAddress,
} from '~/features/account/google/google-return';
import {
    type KeptStart,
    takeGoogleStart,
} from '~/features/account/google/state-cookie';
import { writeLinkCode } from '~/features/account/link/link-cookie';
import { PASSWORD_ADDRESS_AFTER_CONFIRMING } from '~/features/account/password/undone';
import { startSession } from '~/features/account/server/start-session';
import { PRIVATE_HEADERS } from '~/lib/requests';
import { finishGoogle } from '~/server/shop';

async function finish(
    parameters: URLSearchParams,
    start: KeptStart | null,
): Promise<string> {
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
    const start = await takeGoogleStart();
    const address = localizedPath(
        await finish(nextUrl.searchParams, start),
        start?.language ?? DEFAULT_LOCALE,
    );
    return NextResponse.redirect(new URL(address, environment.SITE_ADDRESS), {
        headers: PRIVATE_HEADERS,
        status: 303,
    });
}
