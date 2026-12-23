<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Customer\ConfirmedEmail;
use App\Customer\Identity\CustomerAccountRole;
use App\Customer\Identity\VerifiedCustomerIdentity;

final class FederatedCustomerRegistration
{
    private ?VerifiedCustomerIdentity $identity = null;

    public function create(VerifiedCustomerIdentity $identity): int|\WP_Error
    {
        if ($this->identity !== null) {
            throw new CustomerRegistrationAlreadyActive();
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
     * @param array{user_email?: string, role?: string, ...} $data
     * @return array{user_email?: string, role?: string, ...}
     */
    public function constrainData(array $data): array
    {
        if ($this->identity !== null) {
            $data['user_email'] = $this->identity->email;
            $data['role'] = CustomerAccountRole::Customer->value;
        }

        return $data;
    }
}
