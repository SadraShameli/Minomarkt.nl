<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\ConfirmedEmail;
use App\Customer\Customer;
use App\Customer\Preferences;
use App\Helpers\PanelTone;
use App\Helpers\Toast;
use App\Helpers\ToastType;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountFormGuard;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\Request\PreferencesRequest;
use App\ThirdParty\Account\SectionPlacement;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Newsletter\AccountSubscription;
use App\ThirdParty\Newsletter\NewsletterContact;
use App\ThirdParty\Newsletter\NewsletterOptIn;
use App\ThirdParty\Newsletter\NewsletterProviderInterface;
use App\ThirdParty\Newsletter\NewsletterProviderResolver;
use App\ThirdParty\Newsletter\NewsletterReference;
use App\ThirdParty\Newsletter\NewsletterReferenceKind;
use App\ThirdParty\Newsletter\NewsletterSyncResult;
use App\ThirdParty\Newsletter\SignupQueue;
use App\ThirdParty\Newsletter\SignupStorageUnavailable;
use App\ThirdParty\Newsletter\SubscriptionDisposition;
use App\ThirdParty\Notifications\Emails\AdminAlertMail;
use App\ThirdParty\Pickup\SlotEngine;

final class PreferencesSection extends AbstractAccountSection
{
    public const SLUG = 'voorkeuren';

    public const ACTION_SAVE = 'mino_preferences_save';

    private const string PLACE = 'preferences';

    /** @var array{dietary: array<int, string>, pickupWindow: string, newsletter: bool}|null */
    private ?array $refused = null;

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Voorkeuren', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/user';
    }

    public function priority(): int
    {
        return 80;
    }

    public function bootstrap(): void
    {
        add_action('template_redirect', [$this, 'handleSave'], 5);
        add_action('woocommerce_admin_order_data_after_billing_address', [$this, 'renderAdminPreferences']);
    }

    public function heading(): SectionHeading
    {
        return AccountEditSection::groupHeading();
    }

    public function placement(): SectionPlacement
    {
        return SectionPlacement::Tab;
    }

    public function navParentSlug(): string
    {
        return AccountEditSection::SLUG;
    }

    public function tone(): PanelTone
    {
        return PanelTone::Sand;
    }

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::Plate;
    }

    public function render(string $subpath): AccountPage
    {
        $userId = get_current_user_id();
        $slotTimes = (new SlotEngine())->getTemplateSlotTimes();

        return $this->view('woocommerce/myaccount/preferences.twig', [
            'preferences' => $this->refused ?? self::getPreferences($userId),
            'dietaryChoices' => self::dietaryChoices(),
            'pickupWindows' => [Preferences::PICKUP_WINDOW_ANY => __('Geen voorkeur', 'minomarkt')] + $slotTimes,
            'saveFields' => AccountFormGuard::fields(self::ACTION_SAVE),
            'owner' => AccountFormGuard::owner(),
            'newsletterAvailable' => NewsletterProviderResolver::isAvailable(),
        ]);
    }

    public function handleSave(): void
    {
        if (!AccountFormGuard::isPosted(self::ACTION_SAVE)) {
            return;
        }

        $request = PreferencesRequest::fromPost();
        $isAdmitted = AccountFormGuard::admits(self::ACTION_SAVE, MagicLinkReturn::Preferences);
        $customer = Customer::current();
        if (!$isAdmitted || $customer === null) {
            $this->refused = $request->entered();

            return;
        }

        $allowedDietary = array_keys(self::dietaryChoices());
        $allergenIds = [];
        foreach ($request->dietarySlugs as $slug) {
            if (!in_array($slug, $allowedDietary, true)) {
                continue;
            }
            $term = get_term_by('slug', $slug, 'allergen');
            if ($term instanceof \WP_Term) {
                $allergenIds[] = (int) $term->term_id;
            }
        }

        $window = $request->pickupWindow;
        $allowedSlots = array_keys((new SlotEngine())->getTemplateSlotTimes());
        if ($window !== Preferences::PICKUP_WINDOW_ANY && !in_array($window, $allowedSlots, true)) {
            $window = Preferences::PICKUP_WINDOW_ANY;
        }

        $newsletter = $customer->preferences()->newsletter;
        $wantsNewsletter = $request->newsletter ?? $newsletter;
        $newsletterResult = null;
        $provider = null;
        $subscription = new AccountSubscription($customer);
        if ($request->newsletter === false && $newsletter) {
            $subscription->forgetInvitation();
            try {
                (new SignupQueue())->cancelForEmail($customer->email());
            } catch (SignupStorageUnavailable) {
                $this->refused = $request->entered();
                $this->refuse(self::PLACE, Toast::error(__('Je afmelding kon niet worden opgeslagen. Probeer het later opnieuw.', 'minomarkt')));

                return;
            }
        }
        if ($wantsNewsletter !== $newsletter) {
            $provider = NewsletterProviderResolver::make();
            if ($provider !== null) {
                $newsletterResult = $this->sendNewsletterChoice(
                    $provider,
                    $wantsNewsletter,
                    $customer->userId(),
                    new NewsletterContact(email: $customer->email(), firstName: $customer->firstName()),
                );
                $newsletter = $wantsNewsletter && $newsletterResult === NewsletterSyncResult::Synced;
                if ($newsletterResult === NewsletterSyncResult::Invited) {
                    $subscription->expectConfirmation();
                }
            } elseif (!$wantsNewsletter) {
                $newsletter = false;
                $newsletterResult = NewsletterSyncResult::Unavailable;
            }
        }

        $customer->setPreferences(new Preferences(
            allergens: $allergenIds,
            pickupWindow: $window,
            newsletter: $newsletter,
        ));

        $this->settle(
            self::PLACE,
            trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/',
            $this->newsletterOutcome($customer, $wantsNewsletter, $newsletter, $newsletterResult, $provider?->label()),
        );
    }

    private function sendNewsletterChoice(NewsletterProviderInterface $provider, bool $optIn, int $userId, NewsletterContact $contact): NewsletterSyncResult
    {
        if ($contact->email === '') {
            return NewsletterSyncResult::Unavailable;
        }

        if (!$optIn) {
            return $provider->unsubscribe($contact->email) ? NewsletterSyncResult::Synced : NewsletterSyncResult::Failed;
        }

        $reference = NewsletterReference::of(NewsletterReferenceKind::Account, $userId, $contact->email);

        return match ((new NewsletterOptIn($provider))->request($contact, $reference, ConfirmedEmail::isCurrent($userId))->disposition) {
            SubscriptionDisposition::Accepted => NewsletterSyncResult::Synced,
            SubscriptionDisposition::Invited => NewsletterSyncResult::Invited,
            SubscriptionDisposition::Busy => NewsletterSyncResult::Busy,
            SubscriptionDisposition::Retryable, SubscriptionDisposition::Rejected => NewsletterSyncResult::Failed,
        };
    }

    private function newsletterOutcome(Customer $customer, bool $requested, bool $subscribed, ?NewsletterSyncResult $result, ?string $providerLabel): Toast
    {
        if ($result !== null) {
            $this->recordNewsletterConsent($customer->userId(), $subscribed);
        }

        if (!$requested && $result === NewsletterSyncResult::Failed && $providerLabel !== null) {
            $this->reportUnsyncedOptOut($customer, $providerLabel);
        }

        if ($result === NewsletterSyncResult::Busy) {
            return new Toast(ToastType::Info, __('Je voorkeuren zijn opgeslagen, behalve de nieuwsbrief. We kunnen vandaag geen bevestigingsmails versturen. Zet de nieuwsbrief morgen opnieuw aan.', 'minomarkt'), stays: true);
        }
        if ($result === NewsletterSyncResult::Invited) {
            return new Toast(ToastType::Info, __('Voorkeuren opgeslagen. Klik op de link in de e-mail die we je sturen om je aan te melden voor de nieuwsbrief.', 'minomarkt'), stays: true);
        }

        return $result !== null && $requested && !$subscribed
            ? Toast::error(__('Je voorkeuren zijn opgeslagen, maar aanmelden voor de nieuwsbrief is niet gelukt. Probeer het later opnieuw.', 'minomarkt'))
            : Toast::success(__('Voorkeuren opgeslagen.', 'minomarkt'));
    }

    /**
     * @param positive-int $userId
     */
    private function recordNewsletterConsent(int $userId, bool $subscribed): void
    {
        if ($subscribed) {
            update_user_meta($userId, Preferences::META_NEWSLETTER_CONSENT_AT, current_time('mysql'));
        } else {
            delete_user_meta($userId, Preferences::META_NEWSLETTER_CONSENT_AT);
        }
    }

    private function reportUnsyncedOptOut(Customer $customer, string $providerLabel): void
    {
        error_log(sprintf('[Mino Newsletter] Opt-out of user %d was not synced to %s', $customer->userId(), $providerLabel));

        $subject = sprintf(__('Nieuwsbrief-afmelding handmatig verwerken bij %s', 'minomarkt'), $providerLabel);

        $sent = AdminAlertMail::send(
            $subject,
            __('Nieuwsbrief-afmelding handmatig verwerken', 'minomarkt'),
            [
                sprintf(__('Een klant heeft zich afgemeld voor de nieuwsbrief, maar de afmelding kon niet automatisch naar %s worden gestuurd. Op de site is de afmelding wel opgeslagen.', 'minomarkt'), $providerLabel),
                sprintf(__('Verwijder dit e-mailadres handmatig uit de nieuwsbrieflijst bij %1$s: %2$s', 'minomarkt'), $providerLabel, $customer->email()),
            ],
            admin_url('user-edit.php?user_id=' . $customer->userId()),
            __('Gebruiker bekijken', 'minomarkt'),
        );

        if (!$sent) {
            error_log(sprintf('[Mino Newsletter] Opt-out alert for user %d was not mailed', $customer->userId()));
        }
    }

    /**
     * @return array{dietary: array<int, string>, pickupWindow: string, newsletter: bool}
     */
    public static function getPreferences(int $userId): array
    {
        $customer = Customer::for($userId);

        return ($customer?->preferences() ?? Preferences::defaults())->toLegacyArray();
    }

    /**
     * @return array{dietary: array<int, string>, pickupWindow: string, newsletter: bool}
     */
    public static function defaults(): array
    {
        return Preferences::defaults()->toLegacyArray();
    }

    /**
     * @return array<string, string>
     */
    public static function dietaryChoices(): array
    {
        static $cache = null;
        if ($cache !== null) {
            return $cache;
        }

        $terms = get_terms([
            'taxonomy' => 'allergen',
            'hide_empty' => false,
        ]);

        $choices = [];
        if (is_array($terms)) {
            foreach ($terms as $term) {
                $choices[$term->slug] = $term->name;
            }
        }

        return $cache = $choices;
    }

    public function renderAdminPreferences(\WC_Order $order): void
    {
        $userId = (int) $order->get_customer_id();
        if ($userId === 0) {
            return;
        }

        $prefs = self::getPreferences($userId);
        if ($prefs['dietary'] === []) {
            return;
        }

        $labels = self::dietaryChoices();
        $values = array_map(static fn (string $slug): string => $labels[$slug] ?? $slug, $prefs['dietary']);

        printf(
            '<p><strong>%s:</strong> %s</p>',
            esc_html__('Voorkeuren', 'minomarkt'),
            esc_html(implode(', ', $values)),
        );
    }
}
