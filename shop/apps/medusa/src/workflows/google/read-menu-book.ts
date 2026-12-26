import { MenuBookAnswer } from '@minomarkt/shared/shapes/menu-book';

import { readEnvironment } from '../../environment.ts';
import { MenuFault, throwMenuFault } from './menu-fault.ts';

const LONGEST_ANSWER_MS = 10_000;

async function askSite(): Promise<unknown> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    try {
        const answer = await fetch(new URL('/internal/menu-book', SITE_URL), {
            headers: { 'x-site-key': SITE_KEY },
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        });
        return answer.ok ? await answer.json() : null;
    } catch {
        return null;
    }
}

export async function readMenuBook(): Promise<MenuBookAnswer> {
    const book = MenuBookAnswer.safeParse(await askSite());
    return book.success ? book.data : throwMenuFault(MenuFault.SiteSilent);
}
