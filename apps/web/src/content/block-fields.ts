import { flattenAllFields } from 'payload';

import { blocks } from '~/content/lists/made-blocks';
import type { FieldsOf } from '~/features/search/content/page-records';

export const blockFieldsOf: FieldsOf = (slug) => {
    const block = blocks.find((one) => one.slug === slug);
    return block && flattenAllFields({ cache: true, fields: block.fields });
};
