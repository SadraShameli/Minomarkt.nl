import { PageBar } from '~/components/frame/page-bar';
import { ButtonLink } from '~/components/page/button-link';

export function CateringBar({
    anchor,
    phoneUrl,
    title,
}: {
    readonly anchor: string;
    readonly phoneUrl: string | null;
    readonly title: string;
}) {
    return (
        <PageBar aria-label={title} holds={false} role="navigation">
            <ButtonLink
                as="a"
                className="shrink max-[359px]:px-3.5"
                href={`#${anchor}`}
                size="bar"
                variant="dark"
            >
                {title}
            </ButtonLink>
            {phoneUrl && (
                <ButtonLink
                    as="a"
                    className="shrink max-[359px]:px-3.5"
                    href={phoneUrl}
                    size="bar"
                    variant="outline"
                >
                    Bel ons
                </ButtonLink>
            )}
        </PageBar>
    );
}
