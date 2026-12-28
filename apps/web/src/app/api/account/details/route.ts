import { answerOwner } from '~/app/api/account/for-owner';
import { readAccount } from '~/server/shop';

export async function GET(request: Request): Promise<Response> {
    return answerOwner(request, readAccount);
}
