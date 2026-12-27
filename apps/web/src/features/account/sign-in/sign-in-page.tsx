import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    type AccountPlace,
    GooglePurpose,
} from '@minomarkt/shared/values/people';

import { PartMessages } from '~/components/part-messages';
import { GoogleButton } from '~/features/account/google/google-button';
import { readSettings } from '~/server/shop';

import { AuthFrame } from './auth-frame';
import { SignInColumn } from './on-demand';

interface SignInPageProps {
    readonly address?: string;
    readonly heading?: string | undefined;
    readonly intro?: string | undefined;
    readonly notice?: string | undefined;
    readonly returnTo: AccountPlace;
}

export async function SignInPage(props: SignInPageProps) {
    const settings = await readSettings();
    const hasGoogle =
        !isProblem(settings) && settings.google.customerClientId !== '';

    return (
        <AuthFrame
            showsPoints={!isProblem(settings) && settings.points.enabled}
        >
            <PartMessages parts={['signIn']}>
                <SignInColumn
                    {...props}
                    googleButton={
                        hasGoogle && (
                            <GoogleButton
                                purpose={GooglePurpose.SignIn}
                                returnTo={props.returnTo}
                            />
                        )
                    }
                />
            </PartMessages>
        </AuthFrame>
    );
}
