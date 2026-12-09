<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Request;

final readonly class AddressRequest
{
    public function __construct(
        public string $id,
        public string $label,
        public string $firstName,
        public string $lastName,
        public string $company,
        public string $postcode,
        public string $address1,
        public string $address2,
        public string $city,
        public string $phone,
        public bool $isDefault,
    ) {
    }

    public static function fromPost(): self
    {
        $text = static fn (string $key): string => sanitize_text_field((string) wp_unslash($_POST[$key] ?? ''));

        return new self(
            id: $text('address_id'),
            label: $text('label'),
            firstName: $text('first_name'),
            lastName: $text('last_name'),
            company: $text('company'),
            postcode: strtoupper((string) preg_replace('/\s+/', '', $text('postcode'))),
            address1: $text('address_1'),
            address2: $text('address_2'),
            city: $text('city'),
            phone: $text('phone'),
            isDefault: !empty($_POST['is_default']),
        );
    }
}
