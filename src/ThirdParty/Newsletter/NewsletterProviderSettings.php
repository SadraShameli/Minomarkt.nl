<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

interface NewsletterProviderSettings
{
    public function hasCredentials(): bool;
}
