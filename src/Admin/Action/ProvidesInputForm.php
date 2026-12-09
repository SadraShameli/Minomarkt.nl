<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Interaction\ChatForm;
use App\Admin\Interaction\FormSubmission;

interface ProvidesInputForm
{
    public function inputForm(ActionArguments $arguments): ?ChatForm;

    public function inputFromForm(FormSubmission $submission): AdminActionInput;
}
