export const OwnDataKind = {
    ForMachines: 'application/json',
    Readable: 'text/html',
} as const;

export type OwnDataKind = (typeof OwnDataKind)[keyof typeof OwnDataKind];
