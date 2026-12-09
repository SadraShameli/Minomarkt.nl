<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaBatchOperation
{
    /**
     * @param array<string, mixed> $body
     */
    private function __construct(
        private AlgoliaBatchAction $action,
        private array $body,
    ) {
    }

    public static function add(AlgoliaRecord $record): self
    {
        return new self(AlgoliaBatchAction::AddObject, $record->toArray());
    }

    public static function upsert(AlgoliaRecord $record): self
    {
        return new self(AlgoliaBatchAction::UpdateObject, $record->toArray());
    }

    public static function delete(int $postId): self
    {
        return new self(AlgoliaBatchAction::DeleteObject, [AlgoliaAttribute::ObjectId->value => (string) $postId]);
    }

    /**
     * @return array{action: string, body: array<string, mixed>}
     */
    public function toArray(): array
    {
        return ['action' => $this->action->value, 'body' => $this->body];
    }
}
