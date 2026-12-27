export const FileKind = {
    ForMachines: 'json',
    Readable: 'html',
} as const;

export type FileKind = (typeof FileKind)[keyof typeof FileKind];
