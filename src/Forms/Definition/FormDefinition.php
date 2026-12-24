<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormConfirmation;
use App\Forms\FormField;

interface FormDefinition
{
    /**
     * @return list<FormField>
     */
    public function fields(): array;

    public function button(): string;

    public function confirmation(): FormConfirmation;

    public function receiptSubject(): ?string;
}
