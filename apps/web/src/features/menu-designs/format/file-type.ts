export const FileType = { Pdf: 'pdf', Png: 'png' } as const;

export type FileType = (typeof FileType)[keyof typeof FileType];
