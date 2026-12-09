<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

interface PlatformMessage
{
    public function platform(): ChatPlatform;
}
