import { PhotoQuestion } from '@minomarkt/shared/shapes/photos';
import type { NextRequest } from 'next/server';

import { readPhotoList } from '~/server/content/photos';

export async function GET(request: NextRequest): Promise<Response> {
    const question = PhotoQuestion.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    return question.success
        ? Response.json(await readPhotoList(question.data), {
              headers: { 'cache-control': 'no-store' },
          })
        : new Response(null, { status: 400 });
}
