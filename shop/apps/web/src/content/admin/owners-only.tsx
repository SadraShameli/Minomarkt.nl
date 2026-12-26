import { Button } from '@payloadcms/ui';

import { environment } from '~/environment';

export function OwnersOnly() {
    return (
        <>
            <h1>Alleen de eigenaar kan de inhoud van de site aanpassen.</h1>
            <Button
                el="anchor"
                url={new URL('/app', environment.DASHBOARD_ADDRESS).href}
            >
                Terug naar het dashboard
            </Button>
        </>
    );
}
