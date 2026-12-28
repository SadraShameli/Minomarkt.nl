import type { PageLink } from '~/components/page/arrow-link';
import { ActionButton } from '~/components/page/page-actions';
import { cn } from '~/lib/utils';

export function OrderAction({
    className,
    link,
}: {
    readonly className?: string;
    readonly link: PageLink;
}) {
    return (
        <ActionButton
            className={cn('bg-primary-700 hover:bg-primary-800', className)}
            link={link}
        />
    );
}
