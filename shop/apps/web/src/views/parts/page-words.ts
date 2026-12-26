import type { OpenPage, TextView } from '~/server/content';
import { plainText } from '~/server/content-view';

function isText(value: unknown): value is TextView {
    return typeof value === 'object' && value !== null && 'root' in value;
}

export function pageWords({
    blocks,
    text,
}: Pick<OpenPage, 'blocks' | 'text'>): string {
    return [text, ...blocks.map((block) => block.text)]
        .map((part) => {
            if (isText(part)) {
                return plainText(part.root);
            }
            return typeof part === 'string' ? part : '';
        })
        .join(' ');
}
