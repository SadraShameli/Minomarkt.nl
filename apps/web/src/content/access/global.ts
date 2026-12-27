import { ownerOnly } from './owner';

export const GLOBAL_ACCESS = {
    read: ownerOnly,
    readVersions: ownerOnly,
    update: ownerOnly,
} as const;
