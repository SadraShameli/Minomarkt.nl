import { Input as InputPrimitive } from '@base-ui/react/input';
import * as React from 'react';

import { inputLook } from '~/components/ui/input-look';
import { cn } from '~/lib/utils';

function Input({ className, ...props }: React.ComponentProps<'input'>) {
    return (
        <InputPrimitive
            data-slot="input"
            dir="auto"
            className={cn(inputLook, className)}
            {...props}
        />
    );
}

export { Input };
