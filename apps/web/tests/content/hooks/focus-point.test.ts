import type { PayloadRequest } from 'payload';
import { describe, expect, it } from 'vitest';

import { keepOnlyFocusPoint } from '~/content/hooks/focus-point';

type HookArguments = Parameters<typeof keepOnlyFocusPoint>[0];

const CROP = {
    crop: { x: 0, y: 0 },
    heightInPixels: '20',
    widthInPixels: '20',
};

function run(query: object, file?: object) {
    const req = { file, query } as unknown as PayloadRequest;
    const result = keepOnlyFocusPoint({
        args: { data: { alternativeText: 'x' }, req },
        operation: 'update',
        req,
    } as unknown as HookArguments);
    return { req, result };
}

describe('keepOnlyFocusPoint', () => {
    it('stores the point as numbers, so the file is not made again', () => {
        const { req, result } = run({
            depth: '0',
            uploadEdits: { ...CROP, focalPoint: { x: '0', y: '80.4' } },
        });
        expect(result).toMatchObject({
            data: { alternativeText: 'x', focalX: 0, focalY: 80 },
        });
        expect(req.query).toEqual({ depth: '0' });
    });

    it('keeps the point and drops the crop of a new file', () => {
        const { req, result } = run(
            { uploadEdits: { ...CROP, focalPoint: { x: '10', y: '20' } } },
            {},
        );
        expect(result).toBeUndefined();
        expect(req.query).toEqual({
            uploadEdits: { focalPoint: { x: 10, y: 20 } },
        });
    });

    it.each([
        CROP,
        { focalPoint: { x: '101', y: '5' } },
        { focalPoint: { x: 'left', y: '5' } },
        'x',
    ])('drops %o', (uploadEdits) => {
        const { req, result } = run({ uploadEdits }, {});
        expect(result).toBeUndefined();
        expect(req.query).toEqual({});
    });

    it('leaves a question without edits alone', () => {
        const { req, result } = run({ depth: '0' });
        expect(result).toBeUndefined();
        expect(req.query).toEqual({ depth: '0' });
    });
});
