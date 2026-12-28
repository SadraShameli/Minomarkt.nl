import type { PayloadRequest } from 'payload';
import { describe, expect, it } from 'vitest';

import {
    keepOnlyFocusPoint,
    storeFocusPoint,
} from '~/content/hooks/focus-point';

type OperationArguments = Parameters<typeof keepOnlyFocusPoint>[0];
type ChangeArguments = Parameters<typeof storeFocusPoint>[0];

const CROP = {
    crop: { x: 0, y: 0 },
    heightInPixels: '20',
    widthInPixels: '20',
};

async function run(query: object, file?: object) {
    const context = {};
    const req = { context, file, query } as unknown as PayloadRequest;
    await keepOnlyFocusPoint({
        context,
        req,
    } as unknown as OperationArguments);
    const saved: unknown = await storeFocusPoint({
        context,
        data: { alternativeText: 'x' },
    } as unknown as ChangeArguments);
    return { req, saved };
}

describe('the focus point of a photo', () => {
    it('stores the point as numbers, so the file is not made again', async () => {
        const { req, saved } = await run({
            depth: '0',
            uploadEdits: { ...CROP, focalPoint: { x: '0', y: '80.4' } },
        });
        expect(saved).toEqual({ alternativeText: 'x', focalX: 0, focalY: 80 });
        expect(req.query).toEqual({ depth: '0' });
    });

    it('keeps the point and drops the crop of a new file', async () => {
        const { req, saved } = await run(
            { uploadEdits: { ...CROP, focalPoint: { x: '10', y: '20' } } },
            {},
        );
        expect(saved).toEqual({ alternativeText: 'x' });
        expect(req.query).toEqual({
            uploadEdits: { focalPoint: { x: 10, y: 20 } },
        });
    });

    it.each([
        CROP,
        { focalPoint: { x: '101', y: '5' } },
        { focalPoint: { x: 'left', y: '5' } },
        'x',
    ])('drops %o', async (uploadEdits) => {
        const { req, saved } = await run({ uploadEdits }, {});
        expect(saved).toEqual({ alternativeText: 'x' });
        expect(req.query).toEqual({});
    });

    it('leaves a question without edits alone', async () => {
        const { req, saved } = await run({ depth: '0' });
        expect(saved).toEqual({ alternativeText: 'x' });
        expect(req.query).toEqual({ depth: '0' });
    });
});
