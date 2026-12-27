import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readDishWindow } from '~/app/api/menu/read-window';
import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

export async function GET(
    _: Request,
    { params }: RouteContext<'/api/menu/dishes/[address]'>,
): Promise<Response> {
    const answer = await readDishWindow((await params).address);
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: NEVER_KEPT });
}
