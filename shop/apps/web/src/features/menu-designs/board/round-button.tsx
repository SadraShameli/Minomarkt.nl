import type { ComponentProps } from 'react';

import { Icon, type IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

interface RoundButtonProps extends Omit<
    ComponentProps<typeof Button>,
    'children' | 'className'
> {
    readonly className?: string;
    readonly icon: IconName;
    readonly label: string;
}

export function RoundButton({
    className,
    icon,
    label,
    ...props
}: RoundButtonProps) {
    return (
        <Button
            aria-label={label}
            className={cn(
                'hover:bg-primary-200 disabled:bg-primary-200 disabled:opacity-100',
                className,
            )}
            size="icon-xs"
            variant="outline"
            {...props}
        >
            <Icon name={icon} />
        </Button>
    );
}
