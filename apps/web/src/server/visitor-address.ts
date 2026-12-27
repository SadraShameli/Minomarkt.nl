import 'server-only';

import { headers } from 'next/headers';

import { visitorAddress } from '~/lib/visitor-address';

export async function readVisitorAddress(): Promise<string | null> {
    return visitorAddress(await headers());
}
