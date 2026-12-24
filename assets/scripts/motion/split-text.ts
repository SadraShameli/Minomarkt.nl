const WORD_CLASS = 'mino-entrance__word';
const CHARACTER_CLASS = 'mino-entrance__word--character';
const PIECE_CLASS = 'mino-entrance__piece';
const COPY_CLASS = 'mino-entrance__copy';
const LABEL_CLASS = 'visually-hidden';
const SERVER_WORD = '.mino-page-title__word';
const WORDS = /([ \n\t]+)/;
const CONTROLS = 'a, button, input, select, textarea';

export enum SplitUnit {
    Word,
    Character,
}

interface SplitText {
    copy: HTMLElement;
    pieces: readonly HTMLElement[];
    restore: () => void;
}

export function spokenLabel(text: string): HTMLElement {
    const label = document.createElement('span');
    label.className = LABEL_CLASS;
    label.textContent = text;

    return label;
}

export function joinWords(element: HTMLElement): void {
    const words = [...element.querySelectorAll(SERVER_WORD)];
    if (words.length > 0) {
        element.textContent = words
            .map(({ textContent }) => textContent)
            .join(' ');
    }
}

export function textNodes(root: Node): Text[] {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) {
        if (walker.currentNode instanceof Text) {
            nodes.push(walker.currentNode);
        }
    }

    return nodes;
}

export function splitText(
    element: HTMLElement,
    unit: SplitUnit,
): SplitText | null {
    if (element.querySelector(CONTROLS) !== null) {
        return null;
    }

    const originals = [...element.childNodes];
    const copy = document.createElement('span');
    copy.className = COPY_CLASS;
    copy.setAttribute('aria-hidden', 'true');
    copy.append(...originals.map((node) => node.cloneNode(true)));

    const pieces: HTMLElement[] = [];
    for (const node of textNodes(copy)) {
        const parts =
            unit === SplitUnit.Word ? node.data.split(WORDS) : [...node.data];
        node.replaceWith(
            ...parts.map((part) => {
                if (part.trim() === '') {
                    return part;
                }

                const word = document.createElement('span');
                const piece = document.createElement('span');
                word.className =
                    unit === SplitUnit.Word
                        ? WORD_CLASS
                        : `${WORD_CLASS} ${CHARACTER_CLASS}`;
                piece.className = PIECE_CLASS;
                piece.textContent = part;
                word.append(piece);
                pieces.push(piece);

                return word;
            }),
        );
    }

    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    element.replaceChildren(copy, spokenLabel(text));

    return {
        copy,
        pieces,
        restore: () => {
            element.replaceChildren(...originals);
        },
    };
}
