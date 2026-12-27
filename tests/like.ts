import { expect } from 'vitest';

export const like = {
    any: (kind: unknown): unknown => expect.any(kind),
    anything: (): unknown => expect.anything(),
    arrayContaining: (items: unknown[]): unknown =>
        expect.arrayContaining(items),
    objectContaining: (fields: Record<string, unknown>): unknown =>
        expect.objectContaining(fields),
    stringContaining: (part: string): unknown => expect.stringContaining(part),
};
