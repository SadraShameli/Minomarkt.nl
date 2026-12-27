import * as z from 'zod';

const RenderRefusal = z
    .object({ cause: z.string().default(''), text: z.string().default('') })
    .catch({ cause: '', text: '' });

export interface ReadRenderRefusal {
    readonly message: string;
    readonly text: string;
}

export async function readRenderRefusal(
    response: Response,
): Promise<ReadRenderRefusal> {
    const body: unknown = await response.json().catch(() => null);
    const { cause, text } = RenderRefusal.parse(body);
    const message = [
        `The render service answered ${response.status}`,
        text,
        cause,
    ]
        .filter((part) => part !== '')
        .join(': ');
    return { message, text };
}
