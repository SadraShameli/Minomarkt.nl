import type { MailMessage, SmsMessage } from '../define.ts';

export const messages: readonly (MailMessage | SmsMessage)[] = [];
