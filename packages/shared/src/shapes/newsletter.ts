import * as z from 'zod';

import { SignupState } from '../values/requests.ts';

export const NewsletterAnswer = z.object({ state: z.enum(SignupState) });
export type NewsletterAnswer = z.infer<typeof NewsletterAnswer>;
