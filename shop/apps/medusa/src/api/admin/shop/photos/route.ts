import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { type PhotoList, PhotoQuestion } from '@minomarkt/shared/shapes/photos';

import { readInput } from '~/api/read-input';
import { askPhotos } from '~/workflows/content/ask-photos';

export async function GET(
    { query }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PhotoList>,
): Promise<void> {
    response.json(await askPhotos(readInput(PhotoQuestion, query)));
}
