import { answerOwner } from '~/app/api/account/for-owner';
import { readShownOverview } from '~/features/account/overview/read-overview';

export async function GET(request: Request): Promise<Response> {
    return answerOwner(request, readShownOverview);
}
