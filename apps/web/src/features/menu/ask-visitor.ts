import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

import { OrderingAnswer, VisitorAnswer } from './visitor-answer';

export function askVisitor(signal: AbortSignal): Promise<VisitorAnswer> {
    return askSite(apiRoutes.account.visitor, VisitorAnswer, signal);
}

export function askOrdering(signal: AbortSignal): Promise<OrderingAnswer> {
    return askSite(apiRoutes.ordering, OrderingAnswer, signal);
}
