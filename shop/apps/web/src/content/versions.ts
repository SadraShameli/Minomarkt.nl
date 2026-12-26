const MOST_VERSIONS = 50;

export const VERSIONS_WITH_DRAFTS = {
    drafts: { schedulePublish: { timeFormat: 'HH:mm', timeIntervals: 5 } },
    maxPerDoc: MOST_VERSIONS,
} as const;

export const VERSIONS_THAT_GO_LIVE = { maxPerDoc: MOST_VERSIONS } as const;

export const GLOBAL_VERSIONS = { max: MOST_VERSIONS } as const;
