<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Interaction\IncomingInteraction;
use App\Admin\Interaction\InteractionKind;
use App\Admin\Interaction\InteractionNotice;
use App\Admin\Interaction\UnmigratedInteractionHandler;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class LegacyTelegramCallbackBridge implements UnmigratedInteractionHandler
{
    private const LEGACY_PICKUP_ALL_PREFIX = 'mino:pickupall-';

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function handles(IncomingInteraction $interaction): bool
    {
        return $interaction->kind === InteractionKind::ButtonTap
            && $interaction->actionRef === null
            && $interaction->handle instanceof TelegramInteractionHandle;
    }

    public function touchesPersonalData(IncomingInteraction $interaction): bool
    {
        return false;
    }

    public function handle(IncomingInteraction $interaction, ActorIdentity $actor): void
    {
        $handle = $interaction->handle;
        if (!$handle instanceof TelegramInteractionHandle) {
            return;
        }

        $client = $handle->client();
        $data = $handle->callbackData;

        if (str_starts_with($data, self::LEGACY_PICKUP_ALL_PREFIX)) {
            $client->answerCallbackQuery($handle->callbackQueryId, InteractionNotice::ConfirmationInvalid->message(), true);

            return;
        }

        $client->answerCallbackQuery($handle->callbackQueryId, InteractionNotice::InvalidAction->message(), true);
    }
}
