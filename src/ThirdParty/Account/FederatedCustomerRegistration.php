<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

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
            return wc_create_new_customer($identity->email, '', '', [
                'first_name' => $identity->givenName,
                'last_name' => $identity->familyName,
            ]);
        } finally {
            remove_filter('woocommerce_new_customer_data', $constrainData, PHP_INT_MAX);
            $this->identity = null;
        }
    }

    public function isActiveFor(string $email): bool
    {
        return $this->identity !== null && hash_equals($this->identity->email, $email);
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
