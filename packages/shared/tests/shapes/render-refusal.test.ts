import { readRenderRefusal } from '@minomarkt/shared/shapes/render-refusal';
import { describe, expect, it } from 'vitest';

describe('readRenderRefusal', () => {
    it('tells what went wrong, without the words of the page', async () => {
        const response = Response.json(
            { cause: 'Error: slow', code: 'failed', text: 'No file' },
            { status: 500 },
        );
        await expect(readRenderRefusal(response)).resolves.toEqual({
            message: 'The render service answered 500: failed: Error: slow',
            text: 'No file',
        });
    });

    it.each(['', '<html>', '"text"'])(
        'has only the status when the answer is %j',
        async (body) => {
            const response = new Response(body, { status: 502 });
            await expect(readRenderRefusal(response)).resolves.toEqual({
                message: 'The render service answered 502',
                text: '',
            });
        },
    );
});
