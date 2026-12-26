import { PageBar } from '~/components/frame/page-bar';
import { Button } from '~/components/ui/button';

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
            <Button
                className="shrink max-[359px]:px-3.5"
                nativeButton={false}
                render={<a href={`#${anchor}`} />}
                size="bar"
                variant="dark"
            >
                {title}
            </Button>
            {phoneUrl && (
                <Button
                    className="shrink max-[359px]:px-3.5"
                    nativeButton={false}
                    render={<a href={phoneUrl} />}
                    size="bar"
                    variant="outline"
                >
                    Bel ons
                </Button>
            )}
        </PageBar>
    );
}
