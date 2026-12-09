<?php

declare(strict_types=1);

namespace App\Customer;

final class Address
{
    public function __construct(
        public readonly string $id,
        public readonly string $label,
        public readonly string $firstName,
        public readonly string $lastName,
        public readonly string $company,
        public readonly string $postcode,
        public readonly string $address1,
        public readonly string $address2,
        public readonly string $city,
        public readonly string $phone,
        public readonly bool $isDefault,
    ) {
    }

    /**
     * @param array<string, mixed> $row
     */
    public static function fromAcfRow(array $row): self
    {
        $id = (string) ($row['id'] ?? '');
        if ($id === '') {
            $id = wp_generate_uuid4();
        }

        return new self(
            id: $id,
            label: (string) ($row['label'] ?? ''),
            firstName: (string) ($row['first_name'] ?? ''),
            lastName: (string) ($row['last_name'] ?? ''),
            company: (string) ($row['company'] ?? ''),
            postcode: (string) ($row['postcode'] ?? ''),
            address1: (string) ($row['address_1'] ?? ''),
            address2: (string) ($row['address_2'] ?? ''),
            city: (string) ($row['city'] ?? ''),
            phone: (string) ($row['phone'] ?? ''),
            isDefault: !empty($row['is_default']),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toAcfRow(): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'first_name' => $this->firstName,
            'last_name' => $this->lastName,
            'company' => $this->company,
            'postcode' => $this->postcode,
            'address_1' => $this->address1,
            'address_2' => $this->address2,
            'city' => $this->city,
            'phone' => $this->phone,
            'is_default' => $this->isDefault,
        ];
    }

    public function withDefault(bool $isDefault): self
    {
        return new self(
            id: $this->id,
            label: $this->label,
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
