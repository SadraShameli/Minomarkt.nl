import type { Id } from '@minomarkt/shared/shapes/basics';

import { type Asking, askOwn } from '~/lib/query/ask-own';
import { apiRoutes } from '~/lib/routes';

import { ShownOverview } from './shown-overview';

export function askOverview(owner: Id, asking: Asking): Promise<ShownOverview> {
    return askOwn(owner, apiRoutes.account.overview, ShownOverview, asking);
}
