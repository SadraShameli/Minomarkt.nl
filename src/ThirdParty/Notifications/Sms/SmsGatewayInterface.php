<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

interface SmsGatewayInterface
{
    public function isConfigured(): bool;

    /**
     * @return true|\WP_Error
     */
    public function send(string $phone, string $message): bool|\WP_Error;
}
