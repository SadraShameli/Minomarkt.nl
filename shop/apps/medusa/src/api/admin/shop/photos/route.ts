import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { z } from 'zod';

import { readEnvironment } from '../../../../environment.ts';
import { readInput } from '../../../read-input.ts';

const LONGEST_ANSWER_MS = 10_000;

const Question = z.object({
    folder: z.string().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    word: z.string().trim().max(100).optional(),
});

const PhotoList = z.object({
    folders: z.array(
        z.object({
            id: z.string(),
            name: z.string(),
            parentId: z.string().nullable(),
        }),
    ),
    pages: z.int().nonnegative(),
    photos: z.array(Photo.extend({ name: z.string() })),
});

export type PhotoList = z.infer<typeof PhotoList>;

export async function GET(
    { query }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PhotoList>,
): Promise<void> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const place = new URL('/internal/photos', SITE_URL);
    const question = Object.entries(readInput(Question, query));
    for (const [name, value] of question) {
        if (value !== undefined && value !== '') {
            place.searchParams.set(name, String(value));
        }
    }
    const answer = await fetch(place, {
        headers: { 'x-site-key': SITE_KEY },
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site gave no photos: ${answer.status}.`);
    }
    response.json(PhotoList.parse(await answer.json()));
}
