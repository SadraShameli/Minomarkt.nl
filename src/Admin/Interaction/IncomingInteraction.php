<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Command\CommandKey;

final readonly class IncomingInteraction
{
    /**
     * @param list<string> $commandArguments
     */
    public function __construct(
        public InteractionKind $kind,
        public string $updateId,
        public IncomingActor $actor,
        public ChatConversation $conversation,
        public ?CommandKey $command,
        public array $commandArguments,
        public ?ActionRef $actionRef,
        public ?string $formValue,
        public InteractionHandle $handle,
        public bool $conversationAllowed,
        public string $commandName = '',
        public ?FormSubmission $formSubmission = null,
    ) {
    }
}
