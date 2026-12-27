import { connection } from 'next/server';

import { readSearchPages } from '~/server/content/search-pages';

export async function GET(): Promise<Response> {
    await connection();
    return Response.json(await readSearchPages(), {
        headers: { 'cache-control': 'no-store' },
    });
}
