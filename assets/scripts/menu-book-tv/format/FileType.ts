export type FileExtension = 'pdf' | 'png';

export class FileType {
    static readonly Pdf = new FileType('pdf', true);

    static readonly Png = new FileType('png', false);

    static readonly printable: readonly FileType[] = [
        FileType.Pdf,
        FileType.Png,
    ];

    private constructor(
        readonly extension: FileExtension,
        readonly paged: boolean,
    ) {}

    get label(): string {
        return this.extension.toUpperCase();
    }

    filename(stem: string): string {
        return `${stem}.${this.extension}`;
    }
}
