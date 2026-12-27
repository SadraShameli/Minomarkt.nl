import type { MedusaContainer } from '@medusajs/framework/types';

import { PEOPLE_MODULE } from './index.ts';
import type { PeopleService } from './service.ts';

export function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}
