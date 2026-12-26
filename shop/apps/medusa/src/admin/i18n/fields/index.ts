import { company } from './company.ts';
import { errors } from './errors.ts';
import { google } from './google.ts';
import { hours } from './hours.ts';
import { keys } from './keys.ts';
import { messages } from './messages.ts';
import { newsletter } from './newsletter.ts';
import { ordering } from './ordering.ts';
import { pickup } from './pickup.ts';
import { points } from './points.ts';
import { restaurant } from './restaurant.ts';
import { reviews } from './reviews.ts';
import { running } from './running.ts';
import { search } from './search.ts';
import { telegram } from './telegram.ts';
import { welcome } from './welcome.ts';

const parts = {
    company,
    errors,
    google,
    hours,
    keys,
    messages,
    newsletter,
    ordering,
    pickup,
    points,
    restaurant,
    reviews,
    running,
    search,
    telegram,
    welcome,
};

type Parts = typeof parts;

function pick<Name extends 'blocks' | 'fields' | 'notices'>(name: Name) {
    return Object.fromEntries(
        Object.entries(parts).map(([group, part]) => [group, part[name]]),
    ) as { readonly [Group in keyof Parts]: Parts[Group][Name] };
}

export const blocks = pick('blocks');
export const fields = pick('fields');
export const notices = pick('notices');
