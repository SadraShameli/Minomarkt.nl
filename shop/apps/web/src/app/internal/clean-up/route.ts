import { cleanUpContent } from '~/server/content';

export async function POST(): Promise<Response> {
    return Response.json(await cleanUpContent(new Date()), {
        headers: { 'cache-control': 'no-store' },
    });
}
