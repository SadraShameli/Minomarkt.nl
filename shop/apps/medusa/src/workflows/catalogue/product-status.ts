import type { ProductStatus } from '@medusajs/framework/utils';

export const PRODUCT_STATUS = {
    Draft: 'draft' as ProductStatus.DRAFT,
    Proposed: 'proposed' as ProductStatus.PROPOSED,
    Published: 'published' as ProductStatus.PUBLISHED,
    Rejected: 'rejected' as ProductStatus.REJECTED,
} as const;
