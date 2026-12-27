import { localizedPath } from '@minomarkt/shared/locale-path';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';
import { getLocale } from 'next-intl/server';
import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { linkPageOf } from '~/features/account/link/link-address';
import {
    clearLinkCode,
    writeLinkCode,
} from '~/features/account/link/link-cookie';
import { type MailLink, readMailLink } from '~/features/account/link/mail-link';
import { PRIVATE_HEADERS } from '~/lib/requests';
import { routes } from '~/lib/routes';
import { lookAtLink } from '~/server/shop';

async function pageOf({ code, moment }: MailLink): Promise<string> {
    if (moment !== null) {
        return linkPageOf(moment);
    }
    const link = await lookAtLink({ code });
    return !isProblem(link) && link.kind === LinkKind.SetPassword
        ? routes.account.password
        : linkPageOf(moment);
}

export async function GET({ nextUrl }: NextRequest): Promise<NextResponse> {
    const link = readMailLink(nextUrl.searchParams);
    await (link === null ? clearLinkCode() : writeLinkCode(link.code));
    const page = link === null ? linkPageOf(null) : await pageOf(link);
    const address = localizedPath(page, await getLocale());
    return NextResponse.redirect(new URL(address, environment.SITE_ADDRESS), {
        headers: PRIVATE_HEADERS,
        status: 303,
    });
}
