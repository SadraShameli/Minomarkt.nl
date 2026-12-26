import { buttonVariants } from '~/components/ui/button';
import { cn } from '~/lib/utils';

export const CONTENT_ID = 'content';

export function SkipLink() {
    return (
        <a
            className={cn(
                buttonVariants({ variant: 'dark' }),
                'fixed top-4 left-4 z-60 focus-on-dark focus-visible:-outline-offset-6 not-focus:pointer-events-none not-focus:[clip-path:inset(50%)] print:hidden',
            )}
            href={`#${CONTENT_ID}`}
        >
            Naar inhoud
        </a>
    );
}
