import { MedusaService } from '@medusajs/framework/utils';
import { CouponRule } from './models/coupon-rule.ts';
import { CouponUse } from './models/coupon-use.ts';

export class CouponsService extends MedusaService({ CouponRule, CouponUse }) {}
