import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type NextRequest, NextResponse } from 'next/server';

import { LinkKind } from '~/content/fields/link';
import { environment } from '~/environment';
import { routes } from '~/lib/routes';
import { Preview, startPreview } from '~/server/preview';
import { readMenuWithDraft } from '~/server/shop';

const LISTS = {
    [LinkKind.Dish]: 'dishes',
    [LinkKind.Package]: 'packages',
} as const;

const HEADERS = {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
} as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const preview = Preview.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!preview.success) {
        return new NextResponse(null, { headers: HEADERS, status: 404 });
    }
    const { address, code, kind } = preview.data;
    const menu = await readMenuWithDraft(code);
    if (
        isProblem(menu) ||
        !menu[LISTS[kind]].some((placed) => placed.address === address)
    ) {
        return new NextResponse(null, { headers: HEADERS, status: 404 });
    }
    await startPreview(preview.data);
    return NextResponse.redirect(
        new URL(routes[kind]({ address }), environment.SITE_ADDRESS),
        { headers: HEADERS, status: 303 },
    );
}
