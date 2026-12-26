import { LogOutIcon } from '@payloadcms/ui';

export function Leave() {
    return (
        <form action="/staff/leave" method="post">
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
