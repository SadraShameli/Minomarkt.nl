import { z } from 'zod';

export const Words = z.string().trim().min(1).max(100);
