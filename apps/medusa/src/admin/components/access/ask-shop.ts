import { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { pagePerson } from './page-person';

export type ShopAnswer =
    | { readonly answer: unknown; readonly isDone: true }
    | { readonly isDone: false; readonly problem: ShopProblem | null };

const NO_SHOP_BEHIND: ReadonlySet<number> = new Set([502, 503, 504]);

function readAnswer(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

export async function askShop(
    address: `/admin/shop/${string}`,
    {
        actionKey,
        body,
        isOwnRefresh = false,
        method = body === undefined ? 'GET' : 'POST',
    }: {
        readonly actionKey?: string;
        readonly body?: Readonly<Record<string, unknown>>;
        readonly isOwnRefresh?: boolean;
        readonly method?: 'DELETE' | 'GET' | 'POST';
    } = {},
): Promise<ShopAnswer> {
    const response = await pagePerson.ask(address, {
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: {
            ...(body !== undefined && { 'content-type': 'application/json' }),
            ...(actionKey !== undefined && { 'x-action-key': actionKey }),
            ...(isOwnRefresh && { 'x-own-refresh': '1' }),
        },
        method,
    });
    const answer = readAnswer(await response.text());
    if (response.ok) {
        return { answer, isDone: true };
    }
    const problem = ShopProblem.safeParse(answer).data ?? null;
    if (problem === null && NO_SHOP_BEHIND.has(response.status)) {
        throw new Error('The shop gave no answer');
    }
    return { isDone: false, problem };
}
