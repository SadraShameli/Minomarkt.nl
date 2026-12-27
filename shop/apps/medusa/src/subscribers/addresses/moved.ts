import {
    ProductCategoryWorkflowEvents,
    ProductTagWorkflowEvents,
    ProductWorkflowEvents,
} from '@medusajs/framework/utils';
import { SHOP_EVENT_CONTENT, ShopEvent } from '@minomarkt/shared/events';
import { z } from 'zod';

import { FinderJob, listen } from '~/lib/listen';
import { ThingSource } from '~/workflows/addresses/read-things';
import {
    reportMoved,
    reportMovedTerm,
} from '~/workflows/addresses/report-moved';

const Changed = z.object({ id: z.string() });

const SOURCES = new Map<string, ThingSource>([
    [ProductCategoryWorkflowEvents.CREATED, ThingSource.Categories],
    [ProductCategoryWorkflowEvents.UPDATED, ThingSource.Categories],
    [ProductTagWorkflowEvents.CREATED, ThingSource.Tags],
    [ProductTagWorkflowEvents.UPDATED, ThingSource.Tags],
    [ProductWorkflowEvents.CREATED, ThingSource.Products],
    [ProductWorkflowEvents.UPDATED, ThingSource.Products],
]);

const listener = listen(
    [ShopEvent.AddressChanged, ...SOURCES.keys()],
    'addresses/moved',
    async ({ content, event, scope }) => {
        const source = SOURCES.get(event);
        await (source === undefined
            ? reportMovedTerm(
                  scope,
                  SHOP_EVENT_CONTENT[ShopEvent.AddressChanged].parse(content),
              )
            : reportMoved(scope, source, Changed.parse(content).id));
    },
    { foundBy: FinderJob.MovedAddresses },
);

export default listener;

export const config = listener.config;
