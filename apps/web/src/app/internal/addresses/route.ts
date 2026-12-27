import { connection } from 'next/server';

import { makeAddressBook } from '~/features/addresses/make-address-book';

const HEADERS = { 'cache-control': 'no-store' } as const;

export async function GET(): Promise<Response> {
    await connection();
    const book = await makeAddressBook();
    return book === null
        ? new Response(null, { headers: HEADERS, status: 503 })
        : Response.json(book, { headers: HEADERS });
}
