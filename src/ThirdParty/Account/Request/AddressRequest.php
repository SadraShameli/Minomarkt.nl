<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Request;

use App\Customer\Address;
use App\Customer\Customer;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final readonly class AddressRequest
{
    private const string DUTCH_POSTCODE = '/^[0-9]{4}[A-Z]{2}$/D';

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

    /**
     * @return array<string, string>
     */
    public function errors(): array
    {
        $required = [
            'address_1' => [$this->address1, __('Straat', 'minomarkt')],
            'address_2' => [$this->address2, __('Nummer en toevoeging', 'minomarkt')],
            'postcode' => [$this->postcode, __('Postcode', 'minomarkt')],
            'city' => [$this->city, __('Plaats', 'minomarkt')],
        ];
        $errors = [];
        foreach ($required as $field => [$value, $label]) {
            if ($value === '') {
                $errors[$field] = sprintf(__('%s is een verplicht veld.', 'minomarkt'), $label);
            }
        }
        if ($this->postcode !== '' && preg_match(self::DUTCH_POSTCODE, $this->postcode) !== 1) {
            $errors['postcode'] = __('Vul een postcode in zoals 1234 AB.', 'minomarkt');
        }
        if (PhoneNumber::isInvalid($this->phone)) {
            $errors['phone'] = PhoneNumber::invalidMessage();
        }

        return $errors;
    }

    public function toAddress(Customer $customer): Address
    {
        return new Address(
            id: $this->id !== '' ? $this->id : wp_generate_uuid4(),
            label: $this->label,
            firstName: $this->firstName !== '' ? $this->firstName : $customer->firstName(),
            lastName: $this->lastName !== '' ? $this->lastName : $customer->lastName(),
            company: $this->company,
            postcode: $this->postcode,
            address1: $this->address1,
            address2: $this->address2,
            city: $this->city,
            phone: $this->phone,
            isDefault: $this->isDefault,
        );
    }

    /**
     * @return array<string, string|bool>
     */
    public function entered(): array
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
}
