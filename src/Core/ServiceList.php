<?php

declare(strict_types=1);

namespace App\Core;

use App\ThirdParty\Google\OAuth\GoogleOAuthController;
use App\ThirdParty\Nextend\CustomerAccounts;
use App\ThirdParty\Nextend\EncryptedCredentials;
use App\ThirdParty\Nextend\LocalCallback;
use App\ThirdParty\Nextend\SocialLogin;
use App\ThirdParty\Nextend\SocialLoginNotices;
use App\Core\Composition\GoogleComposition;
use App\Core\Composition\ServicesComposition;
use App\Core\Composition\PrintingComposition;
use App\Core\Cache\CacheInvalidator;
use App\Core\Cache\CatalogCacheWarmer;
use App\Core\Http\NonceAjax;
use App\Customer\Privacy\CustomerPrivacy;
use App\ThirdParty\ACF\ACF;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBoardPreloads;
use App\ThirdParty\Analytics\AnalyticsFlash;
use App\ThirdParty\Analytics\BrowserTags;
use App\ThirdParty\GravityForms\NewsletterScripts;
use App\ThirdParty\Analytics\Ga4OrderReporter;
use App\ThirdParty\Analytics\OrderAnalyticsCapture;
use App\ThirdParty\Algolia\AlgoliaConversions;
use App\ThirdParty\Algolia\AlgoliaSync;
use App\ThirdParty\Account\AccountForms;
use App\ThirdParty\Account\ChangePasswordAddress;
use App\ThirdParty\Account\GuestOrderClaim;
use App\ThirdParty\Account\LoginThrottle;
use App\ThirdParty\Account\LostPasswordGuard;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\Reorder;
use App\ThirdParty\Bundle\BundleCart;
use App\ThirdParty\Checkout\CancellationRefund;
use App\ThirdParty\Checkout\CheckoutFields;
use App\ThirdParty\Checkout\GuestCouponLimit;
use App\ThirdParty\Checkout\CheckoutFragments;
use App\ThirdParty\Checkout\CheckoutRateLimit;
use App\ThirdParty\Checkout\ForcePickup;
use App\ThirdParty\Checkout\GuestCheckout;
use App\ThirdParty\Checkout\MarketingNotice;
use App\ThirdParty\Checkout\OrderLimits;
use App\ThirdParty\Checkout\OrderPayGuard;
use App\ThirdParty\Checkout\OrderStatuses;
use App\ThirdParty\Checkout\PaymentFailureFallback;
use App\ThirdParty\Checkout\ShoppingGuard;
use App\ThirdParty\Checkout\VatRates;
use App\ThirdParty\Complianz\ConsentBanner;
use App\ThirdParty\Complianz\CookiePolicyStatistics;
use App\ThirdParty\Complianz\LegalDocumentStyles;
use App\ThirdParty\Facet\Facet;
use App\ThirdParty\GravityForms\CateringRequestTimingValidation;
use App\ThirdParty\GravityForms\FormAutofill;
use App\ThirdParty\GravityForms\GravityForms;
use App\ThirdParty\GravityForms\GravityFormsLoader;
use App\ThirdParty\GravityForms\NotificationBranding;
use App\ThirdParty\GravityForms\PrivacyPolicyMergeTag;
use App\ThirdParty\Loyalty\LoyaltyCouponGuard;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\OrderLedgerReconciler;
use App\ThirdParty\Newsletter\NewsletterFormSubscriber;
use App\ThirdParty\Newsletter\NewsletterOrderSync;
use App\ThirdParty\Newsletter\NewsletterWebhookSecret;
use App\ThirdParty\Notifications\AdminAlerts;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOptOut;
use App\ThirdParty\Notifications\StockAlertNotifier;
use App\ThirdParty\Notifications\Emails\OrderEmailDetails;
use App\ThirdParty\Notifications\Emails\MailLayoutWrapper;
use App\ThirdParty\Notifications\Emails\StockAlertLink;
use App\ThirdParty\Pickup\Pickup;
use App\ThirdParty\Pickup\PickupSlotMetaBox;
use App\ThirdParty\Pickup\PreorderGuard;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\PrintQueue;
use App\ThirdParty\Printing\PrintAdminPage;
use App\Schema\SchemaJsonLd;
use App\ThirdParty\Woo\AllergenCartValidator;
use App\ThirdParty\Woo\CartAjax;
use App\ThirdParty\Woo\CartFragments;
use App\ThirdParty\Woo\CouponAjax;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\HiddenDefaultProductCategory;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Sentry\SentryService;
use App\ThirdParty\Search\RelevanssiSearch;
use App\ThirdParty\Search\RelevanssiSettings;
use App\ThirdParty\Seo\CataloguePagination;
use App\ThirdParty\Seo\KnowledgeBaseTopicArchiveRedirect;
use App\ThirdParty\Seo\LlmsText;
use App\ThirdParty\Seo\Metadata;
use App\ThirdParty\Seo\OrganizationIdentity;
use App\ThirdParty\Seo\SchemaGraphCleanup;
use App\ThirdParty\Seo\SearchVisibility;
use App\ThirdParty\Seo\ServerPager;
use App\ThirdParty\Woo\QuickView;
use App\ThirdParty\Woo\Reviews\ProductReviewForm;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferService;
use App\ThirdParty\Woo\WoocommerceTimber;

final class ServiceList
{
    /**
     * @return \Generator<int, object>
     */
    public static function instances(GoogleComposition $google, PrintingComposition $printing): \Generator
    {
        $composition = new ServicesComposition($google, $printing);
        foreach (self::classes() as $class) {
            yield $composition->create($class);
        }
    }

    /**
     * @return list<class-string>
     */
    public static function classes(): array
    {
        return [
            ThemeSupports::class,

            ACF::class,
            GoogleOAuthController::class,
            EncryptedCredentials::class,
            LocalCallback::class,
            CustomerAccounts::class,
            SocialLogin::class,
            SocialLoginNotices::class,
            Facet::class,
            Breadcrumbs::class,
            Core::class,
            EmojiScripts::class,
            RequiredFieldMarks::class,
            ChangePasswordAddress::class,
            CacheInvalidator::class,
            CatalogCacheWarmer::class,
            Enqueues::class,
            MenuBoardPreloads::class,
            ExtendTwig::class,
            Gutenberg::class,
            ImageQuality::class,
            SchemaJsonLd::class,
            CataloguePagination::class,
            LlmsText::class,
            KnowledgeBaseTopicArchiveRedirect::class,
            RelevanssiSearch::class,
            RelevanssiSettings::class,
            AlgoliaSync::class,
            AlgoliaConversions::class,
            RewriteRulesVersion::class,
            Metadata::class,
            OrganizationIdentity::class,
            SchemaGraphCleanup::class,
            SearchVisibility::class,
            ServerPager::class,

            Localize::class,
            NonceAjax::class,
            WoocommerceTimber::class,
            ProductOptions::class,
            AllergenCartValidator::class,
            ProductReviewForm::class,
            CartAjax::class,
            CartFragments::class,
            CouponAjax::class,
            BundleCart::class,
            DepositFee::class,
            WelcomeOfferService::class,
            HiddenDefaultProductCategory::class,

            ShoppingGuard::class,
            ForcePickup::class,
            VatRates::class,
            OrderStatuses::class,
            CheckoutFields::class,
            GuestCouponLimit::class,
            CheckoutFragments::class,
            GuestCheckout::class,
            MarketingNotice::class,
            OrderLimits::class,
            CheckoutRateLimit::class,
            OrderAnalyticsCapture::class,
            Ga4OrderReporter::class,
            AnalyticsFlash::class,
            BrowserTags::class,
            NewsletterScripts::class,
            PaymentFailureFallback::class,
            OrderPayGuard::class,
            CancellationRefund::class,
            StockAlertNotifier::class,
            OrderEmailDetails::class,
            Pickup::class,
            PickupSlotMetaBox::class,
            PreorderGuard::class,
            MagicLink::class,
            AccountForms::class,
            LoginThrottle::class,
            LostPasswordGuard::class,
            Reorder::class,
            GuestOrderClaim::class,
            OrderLedgerReconciler::class,
            LoyaltyRedemption::class,
            LoyaltyCouponGuard::class,
            ReviewRequestOptOut::class,
            CustomerPrivacy::class,
            NewsletterOrderSync::class,
            NewsletterFormSubscriber::class,
            NewsletterWebhookSecret::class,

            QuickView::class,
            PrintDispatcher::class,
            PrintQueue::class,
            PrintAdminPage::class,
            GravityForms::class,
            GravityFormsLoader::class,
            FormAutofill::class,
            AdminAlerts::class,
            NotificationBranding::class,
            MailLayoutWrapper::class,
            StockAlertLink::class,
            CateringRequestTimingValidation::class,
            PrivacyPolicyMergeTag::class,
            ConsentBanner::class,
            CookiePolicyStatistics::class,
            LegalDocumentStyles::class,
            SentryService::class,
        ];
    }
}
