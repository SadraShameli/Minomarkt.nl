import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';
import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { PASSWORD_ADDRESS } from '~/features/account/frame/sections';
import {
    linkPageOf,
    type MailLink,
    readMailLink,
} from '~/features/account/link/link-address';
import {
    clearLinkCode,
    writeLinkCode,
} from '~/features/account/link/link-cookie';
import { lookAtLink } from '~/server/shop';

const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

async function pageOf({ code, moment }: MailLink): Promise<string> {
    if (moment !== null) {
        return linkPageOf(moment);
    }
    const link = await lookAtLink({ code });
    return !isProblem(link) && link.kind === LinkKind.SetPassword
        ? PASSWORD_ADDRESS
        : linkPageOf(moment);
}

export async function GET({ nextUrl }: NextRequest): Promise<NextResponse> {
    const link = readMailLink(nextUrl.searchParams);
    await (link === null ? clearLinkCode() : writeLinkCode(link.code));
    const page = link === null ? linkPageOf(null) : await pageOf(link);
    return NextResponse.redirect(new URL(page, environment.SITE_ADDRESS), {
        headers: PRIVATE_HEADERS,
        status: 303,
    });
}
