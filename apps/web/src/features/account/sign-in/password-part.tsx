import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from '~/components/ui/button';
import { PASSWORD_ADDRESS } from '~/features/account/frame/sections';

import { AUTH_LINK } from './auth-look';
import { PasswordField } from './password-field';
import { SignInWay, WAY_FIELD } from './sign-in-state';

interface PasswordPartProps {
    readonly field: Omit<
        ComponentProps<typeof PasswordField>,
        'autoComplete' | 'label'
    >;
    readonly isBusy: boolean;
    readonly isShown: boolean;
    readonly staySignedIn: ReactNode;
}

export function PasswordPart({
    field,
    isBusy,
    isShown,
    staySignedIn,
}: PasswordPartProps) {
    return (
        <div
            className="grid gap-[inherit]"
            data-password-shown={isShown ? '' : undefined}
            hidden={!isShown}
        >
            <PasswordField
                {...field}
                autoComplete="current-password"
                label="Wachtwoord"
            />
            <div className="flex flex-wrap items-center justify-between gap-x-space-16-20">
                {staySignedIn}
                <Link className={AUTH_LINK} href={PASSWORD_ADDRESS}>
                    <span className="link-line-always">
                        Wachtwoord vergeten?
                    </span>
                </Link>
            </div>
            <Button
                aria-disabled={isBusy}
                className="w-full"
                name={WAY_FIELD}
                type={isShown ? 'submit' : 'button'}
                value={SignInWay.Password}
                variant="dark"
            >
                Inloggen
            </Button>
        </div>
    );
}
