import type { SearchParams } from 'nuqs/server';

import { ownListQuestion } from './list-question';

export function askedQuestion(asked: SearchParams): string {
    return ownListQuestion((name) => {
        const value = asked[name];
        return Array.isArray(value) ? value[0] : value;
    });
}
