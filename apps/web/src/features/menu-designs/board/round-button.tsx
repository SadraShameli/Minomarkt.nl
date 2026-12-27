import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

interface RoundButtonProps extends Omit<
    ComponentProps<typeof Button>,
    'children' | 'className'
> {
    readonly className?: string;
    readonly icon: LucideIcon;
    readonly label: string;
}

export function RoundButton({
    className,
    icon: Icon,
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
            <Icon className="[stroke-width:2.2] rtl:-scale-x-100" />
        </Button>
    );
}
