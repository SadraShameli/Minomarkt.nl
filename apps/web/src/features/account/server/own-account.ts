import 'server-only';

import { cache } from 'react';

import { readAccount } from '~/server/shop';

export const readOwnAccount = cache(readAccount);
