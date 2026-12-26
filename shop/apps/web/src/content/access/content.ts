import { ownerOnly } from './owner';
import { ownerOrPlannedJob } from './planned-job';

export const CONTENT_ACCESS = {
    create: ownerOnly,
    delete: ownerOnly,
    read: ownerOnly,
    readVersions: ownerOnly,
    update: ownerOrPlannedJob,
} as const;
