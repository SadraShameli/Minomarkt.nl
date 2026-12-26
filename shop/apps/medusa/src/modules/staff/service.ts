import { MedusaService } from '@medusajs/framework/utils';
import { ActionLog } from './models/action-log';
import { Confirmation } from './models/confirmation';
import { StaffAccount } from './models/staff-account';
import { StaffMember } from './models/staff-member';

export class StaffService extends MedusaService({
    StaffMember,
    StaffAccount,
    ActionLog,
    Confirmation,
}) {}
