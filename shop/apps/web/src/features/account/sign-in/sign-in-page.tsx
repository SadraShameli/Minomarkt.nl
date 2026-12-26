import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { AccountPlace } from '@minomarkt/shared/shapes/sign-in';

import { readSettings } from '~/server/shop';

import { AuthFrame } from './auth-frame';
import { SignInColumn } from './sign-in-column';

interface SignInPageProps {
    readonly address?: string;
    readonly hasEnded: boolean;
    readonly returnTo: AccountPlace;
}

export async function SignInPage(props: SignInPageProps) {
    const settings = await readSettings();

    return (
        <AuthFrame
            showsPoints={!isProblem(settings) && settings.points.enabled}
        >
            <SignInColumn {...props} />
        </AuthFrame>
    );
}
