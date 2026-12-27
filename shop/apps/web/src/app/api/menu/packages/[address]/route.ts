import { isProblem } from '@minomarkt/shared/shapes/answers';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

import { readPackageWindow } from '~/app/api/menu/read-window';

export async function GET(
    _: Request,
    { params }: RouteContext<'/api/menu/packages/[address]'>,
): Promise<Response> {
    const answer = await readPackageWindow((await params).address);
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: NEVER_KEPT });
}
