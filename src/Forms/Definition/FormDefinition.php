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

    /**
     * @return list<FormField>
     */
    public function formerFields(): array;

    public function button(): string;

    public function noteHtml(): string;

    public function confirmation(): FormConfirmation;

    public function receiptSubject(): ?string;
}
