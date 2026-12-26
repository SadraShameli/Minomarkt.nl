import Link from 'next/link';

import type { DrawingName } from '~/components/drawings';
import { buttonVariants } from '~/components/ui/button';

import { AccountDrawing, DrawingShadow } from './account-drawing';
import { EMPTY_ACTION, EmptyLook } from './empty-look';
import { FOOD_ADDRESS } from './sections';

export function EmptyPicture({ name }: { readonly name: DrawingName }) {
    return (
        <AccountDrawing
            className="[&_svg]:h-auto [&_svg]:w-full"
            name={name}
            shadow={DrawingShadow.Large}
        />
    );
}

interface AccountEmptyProps {
    readonly drawing: DrawingName;
    readonly title: string;
}

export function AccountEmpty({ drawing, title }: AccountEmptyProps) {
    return (
        <EmptyLook
            action={
                <Link
                    className={buttonVariants({ className: EMPTY_ACTION })}
                    href={FOOD_ADDRESS}
                >
                    Eten bestellen
                </Link>
            }
            picture={<EmptyPicture name={drawing} />}
            title={title}
        />
    );
}
