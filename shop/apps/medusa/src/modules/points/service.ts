import { MedusaService } from '@medusajs/framework/utils';
import { PointsEntry } from './models/points-entry.ts';

export class PointsService extends MedusaService({ PointsEntry }) {}
