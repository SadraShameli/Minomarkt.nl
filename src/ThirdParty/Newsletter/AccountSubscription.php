<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Customer\Customer;
use App\Customer\Preferences;

final readonly class AccountSubscription
{
    private const string INVITED = 'mino_newsletter_invited';

    public function __construct(private Customer $customer)
    {
    }

    public static function withEmail(string $email): ?self
    {
        $user = get_user_by('email', $email);
        $customer = $user instanceof \WP_User ? Customer::for($user->ID) : null;

        return $customer !== null ? new self($customer) : null;
    }

    public function email(): string
    {
        return $this->customer->email();
    }

    public function isActive(): bool
    {
        return $this->customer->preferences()->newsletter;
    }

    public function expectConfirmation(): void
    {
        update_user_meta($this->customer->userId(), self::INVITED, '1');
    }

    public function forgetInvitation(): void
    {
        delete_user_meta($this->customer->userId(), self::INVITED);
    }

    public function isInvited(): bool
    {
        return get_user_meta($this->customer->userId(), self::INVITED, true) === '1';
    }

    public function activate(): void
    {
        $this->forgetInvitation();
        if (!$this->isActive()) {
            $this->customer->setPreferences($this->customer->preferences()->withNewsletter(true));
        }
        update_user_meta($this->customer->userId(), Preferences::META_NEWSLETTER_CONSENT_AT, current_time('mysql'));
    }
}
