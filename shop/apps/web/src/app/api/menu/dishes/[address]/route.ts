import { isProblem } from '@minomarkt/shared/shapes/answers';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

import { readDishWindow } from '~/app/api/menu/read-window';

export async function GET(
    _: Request,
    { params }: RouteContext<'/api/menu/dishes/[address]'>,
): Promise<Response> {
    const answer = await readDishWindow((await params).address);
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: NEVER_KEPT });
}
