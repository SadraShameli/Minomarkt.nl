import { whenLoaded } from './whenLoaded';

const FROZEN = 'data-mino-tv-frozen';
const SAME_LINE = 0.4;

export const LETTER_SIZE = 'font-size';

export const COPY_RULES = `[${FROZEN}] * { white-space: nowrap !important; }`;

interface TextPiece {
    readonly breaks: readonly number[];
    readonly first: number;
    readonly last: number;
    readonly letterSize: number;
    readonly node: Text;
}

function middleOf({ height, top }: DOMRect): number {
    return top + height / 2;
}

function pieceOf(node: Text): TextPiece | null {
    const parent = node.parentElement;
    if (parent === null || node.data.trim() === '') {
        return null;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const boxes = Array.from(range.getClientRects());
    const [first] = boxes;
    const last = boxes.at(-1);
    if (first === undefined || last === undefined) {
        return null;
    }

    const letterSize = parseFloat(
        getComputedStyle(parent).getPropertyValue(LETTER_SIZE),
    );
    const breaks: number[] = [];
    if (boxes.length > 1) {
        let line = middleOf(first);
        for (let index = 0; index < node.length; index++) {
            range.setStart(node, index);
            range.setEnd(node, index + 1);
            const [box] = range.getClientRects();
            if (
                box !== undefined &&
                box.width > 0 &&
                middleOf(box) - line > letterSize * SAME_LINE
            ) {
                breaks.push(index);
                line = middleOf(box);
            }
        }
    }

    return {
        breaks,
        first: middleOf(first),
        last: middleOf(last),
        letterSize,
        node,
    };
}

function inlineRoot(node: Node): Node {
    const parent = node.parentElement;

    return parent !== null && getComputedStyle(parent).display === 'inline'
        ? inlineRoot(parent)
        : node;
}

function textPieces(root: HTMLElement): TextPiece[] {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: ({ parentElement }) =>
            parentElement?.closest('svg') === null
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_REJECT,
    });
    const pieces: TextPiece[] = [];
    while (walker.nextNode()) {
        const piece =
            walker.currentNode instanceof Text
                ? pieceOf(walker.currentNode)
                : null;
        if (piece) {
            pieces.push(piece);
        }
    }

    return pieces;
}

function startsNewLine(piece: TextPiece, before: TextPiece): boolean {
    const block = inlineRoot(piece.node).parentNode;

    return (
        block !== null &&
        block === inlineRoot(before.node).parentNode &&
        piece.first - before.last > piece.letterSize * SAME_LINE
    );
}

function keepLines(root: HTMLElement): void {
    const pieces = textPieces(root);
    const starts = pieces
        .filter((piece, index) => {
            const before = pieces[index - 1];

            return before !== undefined && startsNewLine(piece, before);
        })
        .map(({ node }) => inlineRoot(node));

    const boxes = [
        ...starts,
        ...pieces
            .filter(({ breaks }) => breaks.length > 0)
            .map(({ node }) => inlineRoot(node)),
    ]
        .map(({ parentElement }) => parentElement)
        .filter((box) => box !== null)
        .map((box) => ({ box, width: getComputedStyle(box).width }));

    for (const { box, width } of boxes) {
        box.style.minWidth = width;
    }
    for (const start of starts) {
        start.parentNode?.insertBefore(document.createElement('br'), start);
    }
    for (const { breaks, node } of pieces) {
        for (const index of [...breaks].reverse()) {
            node.splitText(index).before(document.createElement('br'));
        }
    }
    root.setAttribute(FROZEN, '');
}

function keepLetterSizes(root: HTMLElement): void {
    const sizes = [root, ...root.querySelectorAll<HTMLElement>('*')]
        .filter((element) => element.parentElement?.closest('svg') === null)
        .map((element) => ({
            element,
            size: getComputedStyle(element).getPropertyValue(LETTER_SIZE),
        }));
    for (const { element, size } of sizes) {
        element.style.setProperty(LETTER_SIZE, size);
    }
}

export async function copyAsShown(page: HTMLElement): Promise<HTMLElement> {
    const copy = document.importNode(page, true);
    page.after(copy);
    await Promise.allSettled(
        Array.from(copy.querySelectorAll('img'), whenLoaded),
    );
    keepLines(copy);
    keepLetterSizes(copy);

    return copy;
}
