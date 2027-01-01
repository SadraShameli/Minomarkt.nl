import { Search, X } from 'lucide-react';
import type { MouseEvent } from 'react';

import { linkTarget } from '~/components/page/arrow-link';
import { navigationMenuTriggerLook } from '~/components/ui/navigation-menu-look';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { NavigationItem } from './navigation';

export const SEARCH_PANEL = 'search';
export const EARLY_FIELD_MARK = 'data-early-search';

export const ROUND_BUTTON =
    'relative grid size-touch flex-none place-items-center rounded-full transition-colors hover:bg-primary-100 focus-visible:rounded-full aria-expanded:bg-primary-950 aria-expanded:text-white desktop:size-13 [&_svg]:size-size-22-24';

export const SEARCH_LOOK = cn(ROUND_BUTTON, 'group/search');

export function leaveToBrowser({
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
}: Pick<MouseEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): boolean {
    return altKey || ctrlKey || metaKey || shiftKey;
}

export function SearchIcons() {
    return (
        <>
            <span className="group-aria-expanded/search:hidden">
                <Search />
            </span>
            <span className="hidden group-aria-expanded/search:block">
                <X />
            </span>
        </>
    );
}

export function LinkItem({ item }: { readonly item: NavigationItem }) {
    return (
        <li>
            <Link className={navigationMenuTriggerLook} {...linkTarget(item)}>
                {unbroken(item.title)}
            </Link>
        </li>
    );
}
