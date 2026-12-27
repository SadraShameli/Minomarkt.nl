import { Fragment, type ReactNode } from 'react';

import { Link } from '~/lib/i18n/navigation';
import { LINK_IN_TEXT } from '~/lib/link-in-text';
import { unbroken } from '~/lib/unbroken';

const PARTS_PER_LINK = 3;

export function LinkedWords({ children }: { readonly children: string }) {
    const parts = children.split(LINK_IN_TEXT);

    return parts.map((part, place): ReactNode => {
        const address = parts[place - 1];
        switch (place % PARTS_PER_LINK) {
            case 0: {
                return <Fragment key={place}>{unbroken(part)}</Fragment>;
            }
            case 2: {
                return (
                    address !== undefined && (
                        <Link className="font-bold" href={address} key={place}>
                            <span className="link-line">{unbroken(part)}</span>
                        </Link>
                    )
                );
            }
            default: {
                return null;
            }
        }
    });
}
