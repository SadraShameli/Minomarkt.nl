<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

interface PlatformAck
{
    public function platform(): ChatPlatform;
}
