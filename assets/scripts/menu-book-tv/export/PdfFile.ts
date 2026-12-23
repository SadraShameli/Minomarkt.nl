import type { PrintPage } from '~/scripts/menu-book-tv/format';

const PDF_MIME = 'application/pdf';
const POINTS_PER_MM = 72 / 25.4;
const CATALOG = 1;
const PAGES = 2;
const FIRST_PAGE = 3;
const OBJECTS_PER_PAGE = 3;
const PNG_PREDICTOR = 15;
const OFFSET_DIGITS = 10;

export interface PdfPicture {
    readonly data: Blob;
    readonly height: number;
    readonly width: number;
}

function points(millimetres: number): string {
    return (millimetres * POINTS_PER_MM).toFixed(2);
}

export class PdfFile {
    private readonly parts: BlobPart[] = [];

    private readonly offsets: number[] = [];

    private readonly pages: number[] = [];

    private length = 0;

    constructor() {
        this.write('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    }

    addPage(page: PrintPage, { data, height, width }: PdfPicture): void {
        const own = FIRST_PAGE + this.pages.length * OBJECTS_PER_PAGE;
        const [content, picture] = [own + 1, own + 2];
        const size = `${points(page.width)} ${points(page.height)}`;
        const drawing = `q ${points(page.width)} 0 0 ${points(page.height)} 0 0 cm /Picture Do Q`;

        this.pages.push(own);
        this.object(
            own,
            `<< /Type /Page /Parent ${PAGES} 0 R /MediaBox [0 0 ${size}] /Resources << /XObject << /Picture ${picture} 0 R >> >> /Contents ${content} 0 R >>`,
        );
        this.object(
            content,
            `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
        );
        this.object(
            picture,
            `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor ${PNG_PREDICTOR} /Colors 3 /BitsPerComponent 8 /Columns ${width} >> /Length ${data.size} >>\nstream\n`,
            data,
            '\nendstream',
        );
    }

    finish(): Blob {
        const kids = this.pages.map((page) => `${page} 0 R`).join(' ');
        this.object(CATALOG, `<< /Type /Catalog /Pages ${PAGES} 0 R >>`);
        this.object(
            PAGES,
            `<< /Type /Pages /Count ${this.pages.length} /Kids [${kids}] >>`,
        );
        const start = this.length;
        const count = this.offsets.length;
        const rows = this.offsets
            .slice(CATALOG)
            .map(
                (offset) =>
                    `${String(offset).padStart(OFFSET_DIGITS, '0')} 00000 n \n`,
            )
            .join('');
        this.write(
            `xref\n0 ${count}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${count} /Root ${CATALOG} 0 R >>\nstartxref\n${start}\n%%EOF\n`,
        );

        return new Blob(this.parts, { type: PDF_MIME });
    }

    private object(number: number, ...parts: readonly (Blob | string)[]): void {
        this.offsets[number] = this.length;
        this.write(`${number} 0 obj\n`, ...parts, '\nendobj\n');
    }

    private write(...parts: readonly (Blob | string)[]): void {
        for (const part of parts) {
            const bytes =
                part instanceof Blob
                    ? part
                    : Uint8Array.from(part, (sign) => sign.charCodeAt(0));
            this.parts.push(bytes);
            this.length += bytes instanceof Blob ? bytes.size : bytes.length;
        }
    }
}
