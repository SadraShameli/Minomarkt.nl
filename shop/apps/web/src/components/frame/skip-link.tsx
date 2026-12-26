import { ButtonLink } from '~/components/page/button-link';

export const CONTENT_ID = 'content';

export function SkipLink() {
    return (
        <ButtonLink
            as="a"
            className="fixed top-4 left-4 z-60 focus-on-dark focus-visible:-outline-offset-6 not-focus:pointer-events-none not-focus:[clip-path:inset(50%)] print:hidden"
            href={`#${CONTENT_ID}`}
            variant="dark"
        >
            Naar inhoud
        </ButtonLink>
    );
}
