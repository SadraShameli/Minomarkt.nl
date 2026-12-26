import { MedusaService } from '@medusajs/framework/utils';
import { Review } from './models/review';
import { ReviewRequest } from './models/review-request';

export class ReviewsService extends MedusaService({
    Review,
    ReviewRequest,
}) {}
