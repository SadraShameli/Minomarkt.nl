import type { MessagePart, Messages } from './messages';

export const PARTS_OF_EVERY_PAGE = [
    'common',
    'consent',
    'faults',
    'frame',
    'opening',
    'problems',
] as const satisfies readonly MessagePart[];

export function pickParts(
    messages: Messages,
    parts: readonly MessagePart[],
): Partial<Messages> {
    const picked: Partial<Messages> = {};
    for (const part of parts) {
        Object.assign(picked, { [part]: messages[part] });
    }
    return picked;
}
