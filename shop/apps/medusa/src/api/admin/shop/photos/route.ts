import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { type PhotoList, PhotoQuestion } from '@minomarkt/shared/shapes/photos';

import { askPhotos } from '../../../../workflows/content/ask-photos.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { query }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PhotoList>,
): Promise<void> {
    response.json(await askPhotos(readInput(PhotoQuestion, query)));
}
