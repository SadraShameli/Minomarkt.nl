import { dayOf, timeOf } from '@minomarkt/shared/dates';

import { ACTION_NAMES, RESULT_NAMES } from './access/log-texts.ts';
import type { LogLine } from './log-overview.ts';

export function logRow({
    action,
    channel,
    details,
    order,
    person,
    result,
    subject,
    time,
}: LogLine) {
    const moment = new Date(time);
    return {
        Dag: dayOf(moment),
        Tijd: timeOf(moment),
        Persoon: person?.name ?? '',
        Kanaal: channel,
        Actie: Object.hasOwn(ACTION_NAMES, action)
            ? ACTION_NAMES[action as keyof typeof ACTION_NAMES]
            : action,
        Uitkomst: RESULT_NAMES[result],
        Bestelling: order?.number ?? '',
        Onderwerp: subject ?? '',
        Details: JSON.stringify(details),
    };
}
