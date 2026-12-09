<?php

declare(strict_types=1);

namespace App\Deployment;

use RuntimeException;
use stdClass;

final readonly class CredentialUpdate
{
    private function __construct(public string $name, public string $expectedHash, public string $ciphertext)
    {
    }

    public static function fromJson(stdClass $record): self
    {
        if (!isset($record->name, $record->expected_hash, $record->ciphertext) || !is_string($record->name) || !is_string($record->expected_hash) || !is_string($record->ciphertext)) {
            throw new RuntimeException('Invalid deployment credential record.');
        }

        if (preg_match('/^(?:options_notifications_(?:channels_\d+_(?:bot|secret)_token|telegram_bot_token)|options_algolia_admin_api_key)$/D', $record->name) !== 1 || preg_match('/^[a-f0-9]{64}$/D', $record->expected_hash) !== 1) {
            throw new RuntimeException('Unexpected deployment credential destination.');
        }

        return new self($record->name, $record->expected_hash, $record->ciphertext);
    }
}
