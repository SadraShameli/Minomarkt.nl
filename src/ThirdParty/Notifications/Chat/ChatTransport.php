<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\ChatConversation;
use App\Admin\Interaction\ContinuationHandle;
use App\Admin\Interaction\InteractionHandle;

interface ChatTransport
{
    public function platform(): ChatPlatform;

    public function send(ChatConversation $conversation, PlatformMessage $message): ChatDeliveryResult;

    public function edit(ChatConversation $conversation, MessageRef $target, PlatformMessage $message): ChatDeliveryResult;

    public function answer(InteractionHandle $handle, PlatformAck $ack): void;

    public function defer(InteractionHandle $handle): ContinuationHandle;

    public function complete(ContinuationHandle $handle, PlatformMessage $message): ChatDeliveryResult;
}
