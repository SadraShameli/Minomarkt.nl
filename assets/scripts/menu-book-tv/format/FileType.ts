export type FileExtension = 'pdf' | 'png';

export class FileType {
    static readonly Pdf = new FileType('pdf', true);

    static readonly Png = new FileType('png', false);

    private constructor(
        readonly extension: FileExtension,
        readonly paged: boolean,
    ) {}

    filename(stem: string): string {
        return `${stem}.${this.extension}`;
    }
}
