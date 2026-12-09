<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

interface ChatCommandSyncer
{
    public function platform(): ChatPlatform;

    public function sync(): void;
}
