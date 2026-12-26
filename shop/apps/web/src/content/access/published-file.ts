import type { AccessArgs } from 'payload';

import { ownerOnly } from './owner';

export function ownerOrPublishedFile({
    isReadingStaticFile,
    req,
}: AccessArgs): boolean {
    return isReadingStaticFile === true || ownerOnly({ req });
}
