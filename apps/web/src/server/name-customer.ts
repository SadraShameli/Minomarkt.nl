import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';

export async function nameCustomer(id: Id): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return;
    }
    const { nameVisitor } =
        await import('@minomarkt/observability/server-sentry');
    nameVisitor(id);
}
