import { MedusaService } from '@medusajs/framework/utils';
import { BlockedAddress } from './models/blocked-address';
import { CustomerProfile } from './models/customer-profile';
import { MessageRefusal } from './models/message-refusal';
import { NewsletterSignup } from './models/newsletter-signup';
import { OneTimeLink } from './models/one-time-link';
import { PrivacyRequest } from './models/privacy-request';
import { SavedDish } from './models/saved-dish';
import { StockAlert } from './models/stock-alert';

export class PeopleService extends MedusaService({
    CustomerProfile,
    SavedDish,
    OneTimeLink,
    MessageRefusal,
    BlockedAddress,
    NewsletterSignup,
    StockAlert,
    PrivacyRequest,
}) {}
