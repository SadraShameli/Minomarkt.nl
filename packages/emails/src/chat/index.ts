import type { ChatMessage } from '../define.ts';
import { customerAlerts } from './customer-alerts.ts';
import { dishAlerts } from './dish-alerts.ts';
import { generalAlerts } from './general.ts';
import { orderAlerts } from './order-alerts.ts';
import { reportMessages } from './report-message.ts';
import { requestNew } from './request.ts';
import { staffLog } from './staff-log.ts';

export const chatMessages: readonly ChatMessage[] = [
    staffLog,
    ...orderAlerts,
    ...dishAlerts,
    ...customerAlerts,
    requestNew,
    ...generalAlerts,
    ...reportMessages,
];
