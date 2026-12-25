<?php

declare(strict_types=1);

namespace App\Core;

use App\Addresses\AddressKeeper;
use App\Consent\ConsentNotice;
use App\Metrics\RequestMetrics;
use App\Product\CategoryUpkeep;
use App\Profiling\ProfilerPage;
use App\ThirdParty\Google\OAuth\GoogleOAuthController;
use App\ThirdParty\Nextend\CustomerAccounts;
use App\ThirdParty\Nextend\EncryptedCredentials;
use App\ThirdParty\Nextend\LocalCallback;
use App\ThirdParty\Nextend\SocialLogin;
use App\ThirdParty\Nextend\SocialLoginNotices;
use App\Core\Composition\GoogleComposition;
use App\Core\Composition\ServicesComposition;
use App\Core\Composition\PrintingComposition;
use App\Catalogue\CatalogueAddresses;
use App\Core\Cache\CacheInvalidator;
use App\Core\Cache\CatalogCacheWarmer;
use App\Core\Feedback\SessionNotices;
use App\Core\Http\NonceAjax;
use App\Customer\Privacy\CustomerPrivacy;
use App\Customer\Privacy\GuestOrderDataPage;
use App\Photos\PhotoLibrary;
use App\ThirdParty\ACF\ACF;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBoardPreloads;
use App\ThirdParty\ACF\Editor\PageEditor;
use App\ThirdParty\Analytics\AnalyticsFlash;
use App\ThirdParty\Analytics\BrowserTags;
use App\ThirdParty\Analytics\Ga4OrderReporter;
use App\ThirdParty\Analytics\OrderAnalyticsCapture;
use App\ThirdParty\Analytics\SecretAddress;
use App\ThirdParty\Algolia\AlgoliaConversions;
use App\ThirdParty\Algolia\AlgoliaSync;
use App\ThirdParty\Account\AccountForms;
use App\ThirdParty\Account\ChangePasswordAddress;
use App\ThirdParty\Account\AccountMailBudget;
use App\ThirdParty\Account\EmailChange;
use App\ThirdParty\Account\EmailUndo;
use App\ThirdParty\Account\GuestOrderClaim;
use App\ThirdParty\Account\LoginThrottle;
use App\ThirdParty\Account\LostPasswordGuard;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\PasswordLink;
use App\ThirdParty\Account\Reorder;
use App\ThirdParty\Bundle\BundleCart;
use App\ThirdParty\Checkout\CancellationRefund;
use App\ThirdParty\Checkout\CheckoutFields;
use App\ThirdParty\Checkout\CouponLimitPerPerson;
use App\ThirdParty\Checkout\CheckoutFragments;
use App\ThirdParty\Checkout\CheckoutRateLimit;
use App\ThirdParty\Checkout\ClosedOrderRoutes;
use App\ThirdParty\Checkout\ClosedPayLink;
use App\ThirdParty\Checkout\ForcePickup;
use App\ThirdParty\Checkout\GuestCheckout;
use App\ThirdParty\Checkout\MarketingNotice;
use App\ThirdParty\Checkout\OrderLimits;
use App\ThirdParty\Checkout\OrderPayGuard;
use App\ThirdParty\Checkout\OrderStatuses;
use App\ThirdParty\Checkout\PaymentFailureFallback;
use App\ThirdParty\Checkout\ShoppingGuard;
use App\ThirdParty\Checkout\VatRates;
use App\ThirdParty\Google\ReviewsConsent;
use App\Forms\Admin\FormEntriesPage;
use App\Forms\FormEntryPrivacy;
use App\Forms\FormHandler;
use App\Forms\FormStart;
use App\ThirdParty\Woo\WooFields;
use App\ThirdParty\Loyalty\LoyaltyCouponGuard;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\OrderLedgerReconciler;
use App\ThirdParty\Newsletter\NewsletterConfirmation;
use App\ThirdParty\Newsletter\NewsletterOrderSync;
use App\ThirdParty\Newsletter\NewsletterWebhookSecret;
use App\ThirdParty\Notifications\AdminAlerts;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOptOut;
use App\ThirdParty\Notifications\StockAlertNotifier;
use App\ThirdParty\Notifications\Emails\FillerSentenceFilter;
use App\ThirdParty\Notifications\Emails\OrderEmailDetails;
use App\ThirdParty\Notifications\Emails\MailLayoutWrapper;
use App\ThirdParty\Notifications\Emails\StockAlertLink;
use App\ThirdParty\Mollie\CancelledPayment;
use App\ThirdParty\Mollie\CardFieldStyle;
use App\ThirdParty\Mollie\IdealLogo;
use App\ThirdParty\Mollie\PaymentOnReturn;
use App\ThirdParty\Mollie\PaymentTexts;
use App\ThirdParty\Mollie\UnclaimedPayment;
use App\ThirdParty\Pickup\LatePaymentNote;
use App\ThirdParty\Pickup\Pickup;
use App\ThirdParty\Pickup\PickupSlotMetaBox;
use App\ThirdParty\Pickup\PreorderGuard;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\PrintQueue;
use App\ThirdParty\Printing\PrintAdminPage;
use App\Schema\SchemaJsonLd;
use App\ThirdParty\Woo\AllergenCartValidator;
use App\ThirdParty\Woo\CartAjax;
use App\ThirdParty\Woo\CartCount;
use App\ThirdParty\Woo\CouponAjax;
use App\ThirdParty\Woo\CouponTexts;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\DirectOrder;
use App\ThirdParty\Woo\FreshCartPages;
use App\ThirdParty\Woo\HiddenDefaultProductCategory;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductStructuredData;
use App\ThirdParty\Sentry\SentryService;
use App\ThirdParty\Sentry\SentrySpans;
use App\ThirdParty\Search\RelevanssiSearch;
use App\ThirdParty\Search\RelevanssiSettings;
use App\ThirdParty\Seo\CataloguePagination;
use App\ThirdParty\Seo\EmptyBlogArchiveRedirect;
use App\ThirdParty\Seo\KnowledgeBaseTopicArchiveRedirect;
use App\ThirdParty\Seo\LlmsText;
use App\ThirdParty\Seo\Metadata;
use App\ThirdParty\Seo\OrganizationIdentity;
use App\ThirdParty\Seo\SchemaGraphCleanup;
use App\ThirdParty\Seo\SearchVisibility;
use App\ThirdParty\Woo\QuickView;
use App\ThirdParty\Woo\Reviews\ProductReviewForm;
use App\ThirdParty\Woo\WelcomeOffer\SecondWelcomeOrderNote;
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
            EarlyClicks::class,

            ACF::class,
            PageEditor::class,
            GoogleOAuthController::class,
            EncryptedCredentials::class,
            LocalCallback::class,
            CustomerAccounts::class,
            SocialLogin::class,
            SocialLoginNotices::class,
            SessionNotices::class,
            Core::class,
            SecurityHeaders::class,
            PrivateUsers::class,
            EmojiScripts::class,
            WooFields::class,
            ChangePasswordAddress::class,
            CacheInvalidator::class,
            CatalogCacheWarmer::class,
            Enqueues::class,
            MenuBoardPreloads::class,
            PrivateTitle::class,
            ExtendTwig::class,
            UnbrokenText::class,
            Gutenberg::class,
            ImageQuality::class,
            PhotoLibrary::class,
            SchemaJsonLd::class,
            AddressKeeper::class,
            CategoryUpkeep::class,
            CatalogueAddresses::class,
            CataloguePagination::class,
            LlmsText::class,
            KnowledgeBaseTopicArchiveRedirect::class,
            EmptyBlogArchiveRedirect::class,
            RelevanssiSearch::class,
            RelevanssiSettings::class,
            AlgoliaSync::class,
            AlgoliaConversions::class,
            RewriteRulesVersion::class,
            Metadata::class,
            OrganizationIdentity::class,
            SchemaGraphCleanup::class,
            SearchVisibility::class,

            Localize::class,
            NonceAjax::class,
            WoocommerceTimber::class,
            ProductOptions::class,
            AllergenCartValidator::class,
            ProductReviewForm::class,
            CartAjax::class,
            CartCount::class,
            FreshCartPages::class,
            ListPrefetch::class,
            CouponAjax::class,
            CouponTexts::class,
            DirectOrder::class,
            BundleCart::class,
            DepositFee::class,
            WelcomeOfferService::class,
            SecondWelcomeOrderNote::class,
            HiddenDefaultProductCategory::class,
            ProductStructuredData::class,

            ClosedShopUpdates::class,
            ShoppingGuard::class,
            ClosedOrderRoutes::class,
            ForcePickup::class,
            VatRates::class,
            OrderStatuses::class,
            CheckoutFields::class,
            CouponLimitPerPerson::class,
            CheckoutFragments::class,
            GuestCheckout::class,
            MarketingNotice::class,
            OrderLimits::class,
            CheckoutRateLimit::class,
            OrderAnalyticsCapture::class,
            Ga4OrderReporter::class,
            AnalyticsFlash::class,
            BrowserTags::class,
            SecretAddress::class,
            PaymentFailureFallback::class,
            OrderPayGuard::class,
            CancellationRefund::class,
            PaymentOnReturn::class,
            UnclaimedPayment::class,
            CancelledPayment::class,
            CardFieldStyle::class,
            IdealLogo::class,
            PaymentTexts::class,
            ClosedPayLink::class,
            LatePaymentNote::class,
            StockAlertNotifier::class,
            OrderEmailDetails::class,
            Pickup::class,
            PickupSlotMetaBox::class,
            PreorderGuard::class,
            MagicLink::class,
            AccountMailBudget::class,
            EmailChange::class,
            EmailUndo::class,
            AccountForms::class,
            LoginThrottle::class,
            LostPasswordGuard::class,
            PasswordLink::class,
            Reorder::class,
            GuestOrderClaim::class,
            OrderLedgerReconciler::class,
            LoyaltyRedemption::class,
            LoyaltyCouponGuard::class,
            ReviewRequestOptOut::class,
            CustomerPrivacy::class,
            GuestOrderDataPage::class,
            NewsletterConfirmation::class,
            NewsletterOrderSync::class,
            NewsletterWebhookSecret::class,

            QuickView::class,
            PrintDispatcher::class,
            PrintQueue::class,
            PrintAdminPage::class,
            AdminAlerts::class,
            MailLayoutWrapper::class,
            StockAlertLink::class,
            FillerSentenceFilter::class,
            FormHandler::class,
            FormStart::class,
            FormEntryPrivacy::class,
            FormEntriesPage::class,
            ConsentNotice::class,
            ReviewsConsent::class,
            SentryService::class,
            SentrySpans::class,
            ProfilerPage::class,
            RequestMetrics::class,
        ];
    }
}
