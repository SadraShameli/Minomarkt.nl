import { ProductCategoryWorkflowEvents } from '@medusajs/framework/utils';
import { z } from 'zod';

import { listen } from '../../lib/listen.ts';
import { keepCategory } from '../../workflows/catalogue/keep-category.ts';

const Changed = z.object({ id: z.string() });

const listener = listen(
    [
        ProductCategoryWorkflowEvents.CREATED,
        ProductCategoryWorkflowEvents.UPDATED,
    ],
    'catalogue/category-upkeep',
    async ({ content, event, scope }) => {
        await keepCategory(scope).run({
            input: {
                categoryId: Changed.parse(content).id,
                isNew: event === ProductCategoryWorkflowEvents.CREATED,
            },
        });
    },
    {
        foundBy: {
            none: 'the next change of the category does the name again',
        },
    },
);

export default listener;

export const config = listener.config;
