<?php

declare(strict_types=1);

namespace App\Customer;

final class BillingAddress
{
    private const META_FIRST_NAME = 'billing_first_name';

    private const META_LAST_NAME = 'billing_last_name';

    private const META_COMPANY = 'billing_company';

    private const META_ADDRESS_1 = 'billing_address_1';

    private const META_ADDRESS_2 = 'billing_address_2';

    private const META_CITY = 'billing_city';

    private const META_POSTCODE = 'billing_postcode';

    private const META_PHONE = 'billing_phone';

    private const META_COUNTRY = 'billing_country';

    public function __construct(
        public readonly string $firstName = '',
        public readonly string $lastName = '',
        public readonly string $company = '',
        public readonly string $address1 = '',
        public readonly string $address2 = '',
        public readonly string $city = '',
        public readonly string $postcode = '',
        public readonly string $phone = '',
        public readonly string $country = 'NL',
    ) {
    }

    public static function empty(): self
    {
        return new self();
    }

    public static function fromUserMeta(int $userId): self
    {
        if ($userId <= 0) {
            return self::empty();
        }

        return new self(
            firstName: (string) get_user_meta($userId, self::META_FIRST_NAME, true),
            lastName: (string) get_user_meta($userId, self::META_LAST_NAME, true),
            company: (string) get_user_meta($userId, self::META_COMPANY, true),
            address1: (string) get_user_meta($userId, self::META_ADDRESS_1, true),
            address2: (string) get_user_meta($userId, self::META_ADDRESS_2, true),
            city: (string) get_user_meta($userId, self::META_CITY, true),
            postcode: (string) get_user_meta($userId, self::META_POSTCODE, true),
            phone: (string) get_user_meta($userId, self::META_PHONE, true),
            country: (string) (get_user_meta($userId, self::META_COUNTRY, true) ?: 'NL'),
        );
    }

    public function isEmpty(): bool
    {
        return $this->address1 === '' && $this->city === '' && $this->postcode === '';
    }

    public function persistTo(int $userId): void
    {
        if ($userId <= 0) {
            return;
        }

        $postcode = strtoupper((string) preg_replace('/\s+/', '', $this->postcode));

        update_user_meta($userId, self::META_FIRST_NAME, $this->firstName);
        update_user_meta($userId, self::META_LAST_NAME, $this->lastName);
        update_user_meta($userId, self::META_COMPANY, $this->company);
        update_user_meta($userId, self::META_ADDRESS_1, $this->address1);
        update_user_meta($userId, self::META_ADDRESS_2, $this->address2);
        update_user_meta($userId, self::META_CITY, $this->city);
        update_user_meta($userId, self::META_POSTCODE, $postcode);
        update_user_meta($userId, self::META_PHONE, $this->phone);
        update_user_meta($userId, self::META_COUNTRY, $this->country !== '' ? $this->country : 'NL');
    }

    public function withDefaults(string $firstName, string $lastName): self
    {
        return new self(
            firstName: $this->firstName !== '' ? $this->firstName : $firstName,
            lastName: $this->lastName !== '' ? $this->lastName : $lastName,
            company: $this->company,
            address1: $this->address1,
            address2: $this->address2,
            city: $this->city,
            postcode: $this->postcode,
            phone: $this->phone,
            country: $this->country,
        );
    }

    public function toAddress(string $id, string $label, bool $isDefault): Address
    {
        return new Address(
            id: $id,
            label: $label,
            firstName: $this->firstName,
            lastName: $this->lastName,
            company: $this->company,
            postcode: $this->postcode,
            address1: $this->address1,
            address2: $this->address2,
            city: $this->city,
            phone: $this->phone,
            isDefault: $isDefault,
        );
    }
}
