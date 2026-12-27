import * as z from 'zod';

const Count = z.int().nonnegative();

export const SiteCleanUp = z.object({
    earlierPhotos: Count,
    finishedJobs: Count,
    photosPassedOn: Count,
    photosWaiting: Count,
    unknownAddresses: Count,
});

export type SiteCleanUp = z.infer<typeof SiteCleanUp>;
