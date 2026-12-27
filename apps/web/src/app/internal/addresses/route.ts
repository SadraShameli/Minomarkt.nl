import { connection } from 'next/server';
import * as z from 'zod';

import { makeAddressBook } from '~/features/addresses/make-address-book';
import { noteUnknownAddress } from '~/server/content/unknown-addresses';

const UnknownAddress = z.object({
    address: z.string().startsWith('/').max(300),
});

const HEADERS = { 'cache-control': 'no-store' } as const;

export async function GET(): Promise<Response> {
    await connection();
    const book = await makeAddressBook();
    return book === null
        ? new Response(null, { headers: HEADERS, status: 503 })
        : Response.json(book, { headers: HEADERS });
}

export async function POST(request: Request): Promise<Response> {
    const body: unknown = await request.json().catch(() => null);
    const unknown = UnknownAddress.safeParse(body);
    if (!unknown.success) {
        return new Response(null, { headers: HEADERS, status: 400 });
    }
    await noteUnknownAddress(unknown.data.address);
    return new Response(null, { headers: HEADERS, status: 204 });
}
