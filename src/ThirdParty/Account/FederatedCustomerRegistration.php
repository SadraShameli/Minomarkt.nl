<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Customer\ConfirmedEmail;
use App\Customer\EmailAddress;
use App\Customer\Identity\CustomerAccountRole;
use App\Customer\Identity\VerifiedCustomerIdentity;

final class FederatedCustomerRegistration
{
    private const int LONGEST_LOGIN = 60;

    private const int LOGIN_ENDING = 8;

    private ?VerifiedCustomerIdentity $identity = null;

    public function create(VerifiedCustomerIdentity $identity): int|\WP_Error
    {
        if ($this->identity !== null) {
            throw new CustomerRegistrationAlreadyActive();
        }
        if (EmailAddress::isTooLong($identity->email)) {
            return new \WP_Error('mino_email_too_long', EmailAddress::tooLongMessage());
        }
        $this->identity = $identity;
        $constrainData = $this->constrainData(...);
        add_filter('woocommerce_new_customer_data', $constrainData, PHP_INT_MAX);
        try {
            $created = wc_create_new_customer($identity->email, '', '', [
                'first_name' => $identity->givenName,
                'last_name' => $identity->familyName,
            ]);
            if (is_int($created)) {
                ConfirmedEmail::record($created, $identity->email);
            }

            return $created;
        } finally {
            remove_filter('woocommerce_new_customer_data', $constrainData, PHP_INT_MAX);
            $this->identity = null;
        }
    }

    /**
     * @param array{user_login?: string, user_email?: string, role?: string, ...} $data
     * @return array{user_login?: string, user_email?: string, role?: string, ...}
     */
    public function constrainData(array $data): array
    {
        if ($this->identity !== null) {
            $data['user_email'] = $this->identity->email;
            $data['role'] = CustomerAccountRole::Customer->value;
            $data['user_login'] = self::shortLogin($data['user_login'] ?? '');
        }

        return $data;
    }

    private static function shortLogin(string $login): string
    {
        return mb_strlen($login) <= self::LONGEST_LOGIN
            ? $login
            : mb_substr($login, 0, self::LONGEST_LOGIN - self::LOGIN_ENDING - 1) . '-' . strtolower(wp_generate_password(self::LOGIN_ENDING, false));
    }
}
