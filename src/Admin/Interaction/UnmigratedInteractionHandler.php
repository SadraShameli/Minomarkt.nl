<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Actor\ActorIdentity;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

interface UnmigratedInteractionHandler
{
    public function platform(): ChatPlatform;

    public function handles(IncomingInteraction $interaction): bool;

    public function touchesPersonalData(IncomingInteraction $interaction): bool;

    public function handle(IncomingInteraction $interaction, ActorIdentity $actor): void;
}
