<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final readonly class OrderEmailAddress
{
    public string $phoneUrl;

    public function __construct(
        public string $heading,
        public string $addressHtml,
        public string $phone,
        public string $email,
        public string $extraHtml,
    ) {
        $number = (string) preg_replace('/[^\d+]/', '', $phone);
        $this->phoneUrl = $number !== '' ? 'tel:' . $number : '';
    }
}
