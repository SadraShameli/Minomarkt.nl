<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Core\Config\OptionsRepository;
use App\Core\Enqueues;
use App\Core\ExtendTwig;
use App\Core\Feedback\ToastQueue;
use App\Core\Vite;
use App\Customer\Privacy\AddressBookPersonalData;
use App\Customer\Privacy\CustomerPrivacy;
use App\Customer\Privacy\EmailHistoryPersonalData;
use App\Customer\Privacy\LoyaltyPersonalData;
use App\Customer\Privacy\PreferencesPersonalData;
use App\Customer\Privacy\WishlistPersonalData;
use App\Forms\FormHandler;
use App\Schema\SchemaJsonLd;
use App\ThirdParty\Account\FederatedCustomerRegistration;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBoardPreloads;
use App\ThirdParty\Google\OAuth\GoogleOAuthController;
use App\ThirdParty\Loyalty\LoyaltyCouponGuard;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\OrderLedgerReconciler;
use App\ThirdParty\Nextend\CustomerAccounts;
use App\ThirdParty\Nextend\PersonalData;
use App\ThirdParty\Nextend\SocialLoginNotices;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\PrintAdminPage;
use App\ThirdParty\Woo\Reviews\ProductReviewForm;

final readonly class ServicesComposition
{
    private Vite $vite;

    private ToastQueue $toasts;

    private FederatedCustomerRegistration $registration;

    public function __construct(private GoogleComposition $google, private PrintingComposition $printing)
    {
        $this->vite = $printing->vite;
        $this->toasts = new ToastQueue();
        $this->registration = new FederatedCustomerRegistration();
    }

    /** @param class-string $class */
    public function create(string $class): object
    {
        return match ($class) {
            GoogleOAuthController::class => new GoogleOAuthController($this->google->authorizationClient(...)),
            ExtendTwig::class => new ExtendTwig(OptionsRepository::instance(), $this->toasts),
            SchemaJsonLd::class => new SchemaJsonLd(OptionsRepository::instance()),
            LoyaltyCouponGuard::class => new LoyaltyCouponGuard(OptionsRepository::instance()),
            LoyaltyRedemption::class => new LoyaltyRedemption(OptionsRepository::instance()),
            OrderLedgerReconciler::class => new OrderLedgerReconciler(OptionsRepository::instance()),
            Enqueues::class => new Enqueues($this->vite),
            MenuBoardPreloads::class => new MenuBoardPreloads($this->vite),
            PrintDispatcher::class => $this->printing->dispatcher,
            PrintAdminPage::class => new PrintAdminPage($this->printing->dispatcher->receipts),
            FormHandler::class => new FormHandler($this->toasts),
            ProductReviewForm::class => new ProductReviewForm($this->toasts),
            SocialLoginNotices::class => new SocialLoginNotices($this->toasts),
            CustomerAccounts::class => new CustomerAccounts($this->registration),
            MagicLink::class => new MagicLink($this->registration),
            CustomerPrivacy::class => new CustomerPrivacy([
                new LoyaltyPersonalData(),
                new PreferencesPersonalData(),
                new WishlistPersonalData(),
                new AddressBookPersonalData(),
                new EmailHistoryPersonalData(),
                new PersonalData(),
            ]),
            default => new $class(),
        };
    }
}
