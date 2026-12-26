import type { NextRequest } from 'next/server';
import * as z from 'zod';

import { readPhotoList } from '~/server/content';

const Key = z.coerce.number().int().positive();

const Question = z.object({
    folder: Key.optional(),
    page: Key.default(1),
    photo: Key.optional(),
    word: z.string().trim().max(100).optional(),
});

export async function GET(request: NextRequest): Promise<Response> {
    const question = Question.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    return question.success
        ? Response.json(await readPhotoList(question.data), {
              headers: { 'cache-control': 'no-store' },
          })
        : new Response(null, { status: 400 });
}
