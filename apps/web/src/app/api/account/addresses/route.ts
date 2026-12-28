import { answerOwner } from '~/app/api/account/for-owner';
import { readAddresses } from '~/server/shop';

export async function GET(request: Request): Promise<Response> {
    return answerOwner(request, readAddresses);
}
