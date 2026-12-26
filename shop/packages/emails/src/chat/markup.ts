export const LONGEST_TEXT = 4096;

const CUT_SIGN = '…ingekort';
const BETWEEN_SECTIONS = '\n\n';
const BETWEEN_LINES = '\n';
const LAST_SPACE = /\s+\S*$/;
const HALF_SIGN = /[\uD800-\uDBFF]$/;

export const Look = {
    Bold: 'b',
    Code: 'code',
    Italic: 'i',
} as const;

export type Look = (typeof Look)[keyof typeof Look];

export interface Part {
    readonly look?: Look;
    readonly text: string;
    readonly url?: string;
}

export type Line = string | readonly (Part | string)[];

export interface Section {
    readonly foldsOut?: boolean;
    readonly heading?: string;
    readonly lines: readonly Line[];
}

interface Writer {
    readonly fold: (text: string) => string;
    readonly part: (part: Part) => string;
}

export function bold(text: string): Part {
    return { look: Look.Bold, text };
}

export function code(text: string): Part {
    return { look: Look.Code, text };
}

export function italic(text: string): Part {
    return { look: Look.Italic, text };
}

export function link(text: string, url: string): Part {
    return { text, url };
}

function escape(text: string): string {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

const HTML: Writer = {
    fold: (text) => `<blockquote expandable>${text}</blockquote>`,
    part: ({ look, text, url }) => {
        const safe = escape(text);
        const linked =
            url === undefined ? safe : `<a href="${escape(url)}">${safe}</a>`;
        return look === undefined ? linked : `<${look}>${linked}</${look}>`;
    },
};

const PLAIN: Writer = {
    fold: (text) => text,
    part: ({ text, url }) => (url === undefined ? text : `${text} (${url})`),
};

function cutAtWord(text: string, length: number): string {
    const start = text.slice(0, length).replace(HALF_SIGN, '');
    return /^\s/.test(text.slice(length))
        ? start
        : start.replace(LAST_SPACE, '');
}

class Room {
    isFull = false;

    constructor(private left: number) {}

    take(text: string): string {
        if (this.isFull) {
            return '';
        }
        if (text.length <= this.left) {
            this.left -= text.length;
            return text;
        }
        this.isFull = true;
        return /\s/.test(text.slice(0, this.left + 1))
            ? cutAtWord(text, this.left)
            : '';
    }
}

function writeLine(line: Line, room: Room, writer: Writer): string {
    const parts = typeof line === 'string' ? [line] : line;
    return parts
        .map((part) => {
            const whole = typeof part === 'string' ? { text: part } : part;
            const text = room.take(whole.text);
            return text === '' ? '' : writer.part({ ...whole, text });
        })
        .join('');
}

function writeLines(
    lines: readonly Line[],
    room: Room,
    writer: Writer,
): string {
    return lines
        .map((line, place) => {
            const between = place === 0 ? '' : room.take(BETWEEN_LINES);
            return `${between}${writeLine(line, room, writer)}`;
        })
        .join('');
}

function writeSection(
    { foldsOut = false, heading, lines }: Section,
    room: Room,
    writer: Writer,
): string {
    const top =
        heading === undefined
            ? ''
            : writeLine([bold(heading)], room, writer);
    const between =
        top === '' || lines.length === 0 ? '' : room.take(BETWEEN_LINES);
    const body = writeLines(lines, room, writer);
    return `${top}${between}${foldsOut && body !== '' ? writer.fold(body) : body}`;
}

function writeSections(
    sections: readonly Section[],
    room: Room,
    writer: Writer,
): string {
    return sections
        .filter(
            ({ heading, lines }) => heading !== undefined || lines.length > 0,
        )
        .map((section, place) => {
            const between = place === 0 ? '' : room.take(BETWEEN_SECTIONS);
            return `${between}${writeSection(section, room, writer)}`;
        })
        .join('');
}

export function writePlain(sections: readonly Section[]): string {
    return writeSections(sections, new Room(Number.POSITIVE_INFINITY), PLAIN);
}

export function writeHtml(sections: readonly Section[]): string {
    const whole = new Room(LONGEST_TEXT);
    const text = writeSections(sections, whole, HTML);
    if (!whole.isFull) {
        return text;
    }
    const end = `${BETWEEN_LINES}${CUT_SIGN}`;
    const start = writeSections(
        sections,
        new Room(LONGEST_TEXT - end.length),
        HTML,
    );
    return `${start.trimEnd()}${BETWEEN_LINES}${HTML.part(italic(CUT_SIGN))}`;
}
