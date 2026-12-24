<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class AddressChangeTestMails implements TestMailSource
{
    private const string NEW_ADDRESS = 'nieuw@example.com';

    private const string PENDING_ADDRESS_META = '_new_email';

    private const string PENDING_ADMIN_OPTION = 'adminhash';

    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $user = $this->customer->user;

        return [
            new TestMail('wordpress-nieuw-adres-bevestigen', 'WordPress: nieuw e-mailadres bevestigen', fn () => $this->asCustomer(static fn () => self::confirmAddress($user->ID))),
            new TestMail('beheer-nieuw-adres-bevestigen', 'Beheer: nieuw beheeradres bevestigen', fn () => $this->asCustomer(static fn () => StoredValue::keepOption(
                self::PENDING_ADMIN_OPTION,
                static fn () => update_option_new_admin_email('', self::NEW_ADDRESS),
            ))),
            new TestMail('beheer-adres-gewijzigd', 'Beheer: beheeradres gewijzigd', static fn () => wp_site_admin_email_change_notification($user->user_email, self::NEW_ADDRESS, 'admin_email')),
        ];
    }

    private static function confirmAddress(int $userId): void
    {
        $posted = $_POST;
        $_POST['email'] = self::NEW_ADDRESS;

        try {
            StoredValue::keepUserMeta(self::PENDING_ADDRESS_META, static fn () => send_confirmation_on_profile_email($userId));
        } finally {
            $_POST = $posted;
        }
    }

    /**
     * @param \Closure(): mixed $send
     */
    private function asCustomer(\Closure $send): void
    {
        $previous = get_current_user_id();
        wp_set_current_user($this->customer->user->ID);

        try {
            $send();
        } finally {
            wp_set_current_user($previous);
        }
    }
}
