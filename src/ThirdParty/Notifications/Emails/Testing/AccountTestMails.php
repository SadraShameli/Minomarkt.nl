<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\ThirdParty\Account\EmailChange;
use App\ThirdParty\Account\EmailUndo;
use App\ThirdParty\Account\FederatedCustomerRegistration;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\MagicLinkPurpose;
use App\ThirdParty\Newsletter\NewsletterInvitation;
use Automattic\WooCommerce\Internal\CustomerEmailVerification\Emails\CustomerVerifyEmail;
use Automattic\WooCommerce\Internal\CustomerEmailVerification\EmailVerificationService;

final readonly class AccountTestMails implements TestMailSource
{
    private const string NEW_EMAIL = 'nieuw.adres@example.com';

    private const string SAMPLE_TOKEN = 'voorbeeld';

    public function __construct(private \WP_User $user)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $user = $this->user;

        return [
            new TestMail('wachtwoord-gewijzigd', 'Wachtwoord gewijzigd', fn () => $this->updateWithoutSaving(['user_pass' => wp_generate_password()])),
            new TestMail('e-mailadres-gewijzigd', 'E-mailadres gewijzigd', fn () => $this->updateWithoutSaving(['user_email' => self::NEW_EMAIL])),
            new TestMail('nieuw-account', 'Nieuw account, wachtwoord instellen', static fn () => WooEmails::get(\WC_Email_Customer_New_Account::class)->trigger($user->ID, '', true)),
            new TestMail('nieuw-account-eigen-wachtwoord', 'Nieuw account, eigen wachtwoord', static fn () => WooEmails::get(\WC_Email_Customer_New_Account::class)->trigger($user->ID)),
            new TestMail('wachtwoord', 'Nieuw wachtwoord', static fn () => WooEmails::get(\WC_Email_Customer_Reset_Password::class)->trigger($user->user_login, self::resetKey($user))),
            new TestMail('e-mailadres-bevestigen', 'E-mailadres bevestigen', static fn () => WooEmails::get(CustomerVerifyEmail::class)->trigger(
                $user->ID,
                wc_get_container()->get(EmailVerificationService::class)->build_verification_url($user->ID),
            )),
            new TestMail('inloglink', 'Inloglink', static fn () => (new MagicLink(new FederatedCustomerRegistration()))->issueForUser($user->ID)),
            new TestMail('e-mailadres-nieuw-bevestigen', 'Nieuw e-mailadres bevestigen', static fn (): bool => EmailChange::mail(self::SAMPLE_TOKEN)->send($user->user_email)),
            new TestMail('e-mailadres-dit-was-ik-niet', 'E-mailadres wijzigen: melding aan het oude adres', static fn (): bool => EmailUndo::mail(self::SAMPLE_TOKEN, self::NEW_EMAIL)->send($user->user_email)),
            new TestMail('nieuwsbrief-bevestigen', 'Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze)', static fn (): bool => wp_mail($user->user_email, NewsletterInvitation::subject(), NewsletterInvitation::html(home_url('/')), ['Content-Type: text/html; charset=UTF-8'])),
            new TestMail('inloglink-nieuw-account', 'Inloglink na afrekenen', static fn () => (new MagicLink(new FederatedCustomerRegistration()))->issueForUser($user->ID, MagicLinkPurpose::CheckoutAccount->value)),
            new TestMail('wordpress-nieuw-account', 'WordPress: inloggegevens', static fn () => wp_new_user_notification($user->ID, null, 'user')),
            new TestMail('wordpress-wachtwoord', 'WordPress: nieuw wachtwoord', static fn () => retrieve_password($user->user_login)),
        ];
    }

    private static function resetKey(\WP_User $user): string
    {
        $key = get_password_reset_key($user);
        if (is_wp_error($key)) {
            throw new \RuntimeException($key->get_error_message());
        }

        return $key;
    }

    /**
     * @param array<string, string> $changes
     */
    private function updateWithoutSaving(array $changes): void
    {
        $stored = ['user_nicename' => $this->user->user_nicename];
        $keepStored = static fn (): array => $stored;

        remove_all_actions('profile_update');
        add_filter('wp_pre_insert_user_data', $keepStored, PHP_INT_MAX);

        try {
            $result = wp_update_user(['ID' => $this->user->ID] + $changes);
        } finally {
            remove_filter('wp_pre_insert_user_data', $keepStored, PHP_INT_MAX);
        }

        if (is_wp_error($result)) {
            throw new \RuntimeException($result->get_error_message());
        }
    }
}
