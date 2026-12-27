import { LogOutIcon } from '@payloadcms/ui';

import { routes } from '~/lib/routes';

export function Leave() {
    return (
        <form action={routes.staff.leave} method="post">
            <button
                aria-label="Uitloggen"
                className="nav__log-out"
                title="Uitloggen"
                type="submit"
            >
                <LogOutIcon />
            </button>
        </form>
    );
}
