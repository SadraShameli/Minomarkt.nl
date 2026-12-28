import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
} from '~/components/ui/breadcrumb';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

export interface TrailLink {
    readonly title: string;
    readonly url?: string | undefined;
}

export interface TrailProps {
    readonly beat?: number | undefined;
    readonly className?: string;
    readonly links: readonly TrailLink[];
}

export function Trail({ beat, className, links }: TrailProps) {
    return (
        links.length > 0 && (
            <Enter
                beat={beat}
                className={cn('mb-1 desktop:mb-2.5', className)}
                effect={EntranceEffect.Rise}
                render={<Breadcrumb />}
            >
                <BreadcrumbList>
                    {links.map(({ title, url }) => (
                        <BreadcrumbItem key={title}>
                            {url === undefined ? (
                                <BreadcrumbPage>
                                    {unbroken(title)}
                                </BreadcrumbPage>
                            ) : (
                                <BreadcrumbLink render={<Link href={url} />}>
                                    {unbroken(title)}
                                </BreadcrumbLink>
                            )}
                        </BreadcrumbItem>
                    ))}
                </BreadcrumbList>
            </Enter>
        )
    );
}
