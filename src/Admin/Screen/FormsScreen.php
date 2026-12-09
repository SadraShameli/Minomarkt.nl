<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Forms\FormAssignees;
use App\Admin\Action\Forms\FormEntryUpdateInput;
use App\Admin\Actor\Administrator;
use App\Admin\Actor\AdminRole;
use App\Core\Config\OptionsRepository;
use App\ThirdParty\GravityForms\FormEntryFilter;
use App\ThirdParty\GravityForms\FormEntryOperation;
use App\ThirdParty\GravityForms\FormEntryQuery;
use App\ThirdParty\GravityForms\FormEntryQueryFailed;
use App\ThirdParty\GravityForms\FormEntryStatus;
use App\ThirdParty\GravityForms\FormEntryWorkflowOperation;
use App\ThirdParty\GravityForms\FormSubmission;
use App\ThirdParty\GravityForms\FormSubmissionScreen;

final class FormsScreen extends AbstractMenuScreen
{
    public const ENTRY_PREFIX = 'e';

    private const string ASSIGNEE_PREFIX = 'a';

    private const string ARGUMENT_SEPARATOR = '.';

    private const int MAX_ASSIGNEES_PER_ROW = 2;

    private const SEPARATOR = ' · ';

    private const MAX_PREVIEW_LENGTH = 40;

    /** @var list<int> */
    private const DAY_OPTIONS = [7, 30, 90, 0];

    public function __construct(
        private readonly FormEntryQuery $entries,
        private readonly FormSubmissionScreen $detail = new FormSubmissionScreen(),
        private readonly FormAssignees $assignees = new FormAssignees(),
    ) {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Forms;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public static function entryArgument(int $entryId, ?FormsView $view = null): string
    {
        return self::ENTRY_PREFIX . $entryId . ($view !== null ? self::ARGUMENT_SEPARATOR . $view->argument() : '');
    }

    public function build(ScreenRequest $request): Screen
    {
        $argument = trim($request->argument);
        $parts = explode(self::ARGUMENT_SEPARATOR, $argument, 2);
        $target = $parts[0];
        $context = $parts[1] ?? null;
        $entryId = self::id($target, self::ENTRY_PREFIX);
        if ($entryId !== null) {
            return $this->entry($entryId, $request, $context !== null ? FormsView::fromArgument($context) : null);
        }

        $assignment = self::id($target, self::ASSIGNEE_PREFIX);
        if ($assignment !== null && self::canChange($request)) {
            return $this->assigneePicker($assignment, $request);
        }

        return $this->recent($request, FormsView::fromArgument($argument));
    }

    private function recent(ScreenRequest $request, FormsView $view): Screen
    {
        try {
            $slice = $this->entries->page($view->status, $view->days, $request->page, $view->filter);
        } catch (FormEntryQueryFailed $error) {
            error_log($error->getMessage());

            return $this->menu(Icon::Form, __('Formulieren', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(__('Ik kon de inzendingen niet laden. Tik op Vernieuwen om het opnieuw te proberen.', 'minomarkt'), Icon::Warning),
            ])], [], $this->refreshRow($request, ScreenRoute::Home, $view->argument()), null, true);
        }

        $title = sprintf(
            __('Formulieren · %1$s · %2$s · %3$s', 'minomarkt'),
            $view->filter === FormEntryFilter::All ? $view->status->label() : $view->filter->label(),
            $view->days === 0 ? __('Alle datums', 'minomarkt') : sprintf(_n('laatste %d dag', 'laatste %d dagen', $view->days, 'minomarkt'), $view->days),
            sprintf(_n('%d inzending', '%d inzendingen', $slice->total, 'minomarkt'), $slice->total),
        );

        $empty = match (true) {
            !class_exists(\GFAPI::class) => __('Ik kan de inzendingen niet ophalen omdat Gravity Forms niet beschikbaar is.', 'minomarkt'),
            OptionsRepository::instance()->formEntries()->formIds === [] => __('Selecteer eerst formulieren onder Thema-instellingen → Notificaties → Formulierinzendingen in de chat.', 'minomarkt'),
            default => __('Er zijn geen inzendingen voor dit overzicht. Kies onderaan een andere periode of map.', 'minomarkt'),
        };
        $lines = $slice->entries === []
            ? [self::emptyLine($empty)]
            : array_map($this->summaryLine(...), $slice->entries);

        $rows = [];
        if ($slice->entries !== []) {
            $rows[] = new ButtonRow(array_map(
                static fn (FormSubmission $submission): Button => Button::navigate(
                    Icon::Form->label('#' . $submission->entryId),
                    ScreenRoute::Forms,
                    self::entryArgument($submission->entryId, $view),
                    $slice->page,
                ),
                $slice->entries,
            ));
        }

        $rows[] = new ButtonRow(array_map(
            static fn (int $option): Button => $option === $view->days
                ? Button::disabled(self::daysLabel($option))
                : Button::navigate(self::daysLabel($option), ScreenRoute::Forms, (new FormsView($view->status, $option, $view->filter))->argument()),
            self::DAY_OPTIONS,
        ));
        $rows[] = new ButtonRow([
            ...array_map(
                static fn (FormEntryStatus $status): Button => $status === $view->status && $view->filter === FormEntryFilter::All
                    ? Button::disabled($status->label())
                    : Button::navigate($status->label(), ScreenRoute::Forms, (new FormsView($status, $view->days))->argument()),
                FormEntryStatus::cases(),
            ),
            self::filterButton($view, FormEntryFilter::Unread),
            self::filterButton($view, FormEntryFilter::Handled),
        ]);

        return $this->menu(
            Icon::Form,
            $title,
            [
                new ScreenSection(null, $lines),
                ...($slice->entries !== [] ? [new ScreenSection(null, [ScreenLine::text(__('Tik op een inzendingnummer om de antwoorden te lezen. Kies onderaan een map of periode om de lijst te filteren.', 'minomarkt'))])] : []),
            ],
            $rows,
            $this->refreshRow($request, ScreenRoute::Home, $view->argument()),
            $slice->totalPages() > 1 ? new Pagination($slice->page, $slice->totalPages(), ScreenRoute::Forms, $view->argument()) : null,
            true,
        );
    }

    private function entry(int $entryId, ScreenRequest $request, ?FormsView $view): Screen
    {
        $submission = $this->entries->find($entryId);
        $back = $view ?? new FormsView($submission->status ?? FormEntryStatus::Active, 0);
        $navigation = new ButtonRow([
            Button::navigate(__('‹ Formulieren', 'minomarkt'), $this->route(), $back->argument(), $request->page),
            Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), self::entryArgument($entryId, $view), $request->page),
            self::homeButton(),
        ]);

        if ($submission === null) {
            return $this->menu(Icon::Form, sprintf(__('Inzending #%d', 'minomarkt'), $entryId), [new ScreenSection(null, [
                self::emptyLine(__('Deze inzending is niet meer beschikbaar. Ga terug naar Formulieren voor de actuele lijst.', 'minomarkt'), Icon::Search),
            ])], [], $navigation, null, true);
        }

        $built = $this->detail->build($submission);
        $sections = $built->sections;
        $sections[] = new ScreenSection(null, [ScreenLine::text(implode(self::SEPARATOR, [
            $submission->status->label(),
            $submission->isRead ? __('Gelezen', 'minomarkt') : FormEntryFilter::Unread->label(),
            self::workflowLabel($submission),
            $this->assigneeLabel($submission),
        ]))]);
        $rows = [new ButtonRow([Button::url(Icon::Link->label(__('Open in wp-admin', 'minomarkt')), $submission->entryAdminUrl())])];

        if (self::canChange($request)) {
            $sections[] = new ScreenSection(null, [ScreenLine::text(__('Kies hieronder wat je met deze inzending wilt doen. Je krijgt eerst een bevestigingsvraag.', 'minomarkt'))]);
            $operations = array_values(array_filter(FormEntryOperation::cases(), static fn (FormEntryOperation $operation): bool => $operation->isAllowed($submission)));
            $rows[] = new ButtonRow(array_map(
                static fn (FormEntryOperation $operation): Button => Button::action($operation->label(), AdminActionKey::FormEntryUpdate, FormEntryUpdateInput::forEntry($submission, $operation)->argument()),
                $operations,
            ));
            if ($submission->status === FormEntryStatus::Active) {
                $workflow = $submission->workflow;
                $buttons = [];
                if ($this->assignees->all() !== []) {
                    $buttons[] = Button::navigate(FormEntryWorkflowOperation::Assign->label(), $this->route(), self::ASSIGNEE_PREFIX . $entryId);
                }
                if ($workflow->assignee !== null) {
                    $buttons[] = self::workflowButton($submission, FormEntryWorkflowOperation::Unassign);
                }
                $buttons[] = self::workflowButton($submission, $workflow->handled ? FormEntryWorkflowOperation::Reopen : FormEntryWorkflowOperation::Handle);
                $rows[] = new ButtonRow($buttons);
            }
        }

        return $this->invokerOnly($built->title, Icon::Form, $sections, $rows, $navigation, null, true);
    }

    private function assigneePicker(int $entryId, ScreenRequest $request): Screen
    {
        $entry = $this->entries->find($entryId);
        $back = self::backButton($this->route(), self::entryArgument($entryId));
        $rows = [];
        $pagination = null;
        $line = self::emptyLine(__('Deze inzending kan niet worden toegewezen.', 'minomarkt'));
        if ($entry !== null && $entry->status === FormEntryStatus::Active) {
            $choices = array_values(array_filter(
                $this->assignees->all(),
                static fn (Administrator $administrator): bool => $entry->workflow->assignee !== FormAssignees::key($administrator),
            ));
            $slice = PageSlice::of($choices, $request->page, self::MAX_ASSIGNEES_PER_ROW * (ScreenEnvelope::MAX_ROWS - 2));
            foreach (array_chunk($slice->items, self::MAX_ASSIGNEES_PER_ROW) as $chunk) {
                $rows[] = new ButtonRow(array_map(
                    static fn (Administrator $administrator): Button => self::workflowButton($entry, FormEntryWorkflowOperation::Assign, $administrator),
                    $chunk,
                ));
            }
            $line = $rows === []
                ? self::emptyLine(__('Er is geen andere medewerker om aan toe te wijzen.', 'minomarkt'))
                : ScreenLine::text($this->assigneeLabel($entry));
            $pagination = $slice->pagination($this->route(), self::ASSIGNEE_PREFIX . $entryId);
        }

        return $this->menu(
            Icon::Customer,
            sprintf(__('Inzending #%d toewijzen', 'minomarkt'), $entryId),
            [new ScreenSection(null, [$line])],
            $rows,
            new ButtonRow([$back, self::homeButton()]),
            $pagination,
            true,
        );
    }

    private function assigneeLabel(FormSubmission $submission): string
    {
        $key = $submission->workflow->assignee;
        if ($key === null) {
            return __('Niet toegewezen', 'minomarkt');
        }

        $assignee = $this->assignees->find($key);

        return $assignee !== null
            ? sprintf(__('Toegewezen aan %s', 'minomarkt'), FormAssignees::label($assignee))
            : __('Toegewezen aan een voormalig botbeheerder', 'minomarkt');
    }

    private static function workflowLabel(FormSubmission $submission): string
    {
        return $submission->workflow->handled ? FormEntryFilter::Handled->label() : __('Nog af te handelen', 'minomarkt');
    }

    private static function workflowButton(FormSubmission $submission, FormEntryWorkflowOperation $operation, ?Administrator $assignee = null): Button
    {
        return Button::action(
            $assignee !== null ? FormAssignees::label($assignee) : $operation->label(),
            AdminActionKey::FormEntryUpdate,
            FormEntryUpdateInput::forEntry($submission, $operation, $assignee !== null ? FormAssignees::key($assignee) : null)->argument(),
        );
    }

    private static function canChange(ScreenRequest $request): bool
    {
        return $request->actor->role?->atLeast(AdminRole::Owner) === true;
    }

    private static function filterButton(FormsView $view, FormEntryFilter $filter): Button
    {
        return $filter === $view->filter && $view->status === FormEntryStatus::Active
            ? Button::disabled($filter->label())
            : Button::navigate($filter->label(), ScreenRoute::Forms, (new FormsView(FormEntryStatus::Active, $view->days, $filter))->argument());
    }

    private function summaryLine(FormSubmission $submission): ScreenLine
    {
        $parts = [
            '#' . $submission->entryId,
            PlainText::truncate($submission->formTitle, self::MAX_PREVIEW_LENGTH),
            PlainText::dateTime($submission->submittedAt),
            $submission->isRead ? __('Gelezen', 'minomarkt') : FormEntryFilter::Unread->label(),
            self::workflowLabel($submission),
            $this->assigneeLabel($submission),
        ];

        $first = $submission->fields[0] ?? null;
        if ($first !== null) {
            $parts[] = PlainText::truncate($first->displayValue(), self::MAX_PREVIEW_LENGTH);
        }

        return ScreenLine::text(implode(self::SEPARATOR, $parts), Icon::Form);
    }

    private static function id(string $argument, string $prefix): ?int
    {
        if (!str_starts_with($argument, $prefix)) {
            return null;
        }

        $id = substr($argument, strlen($prefix));

        return ctype_digit($id) && (int) $id > 0 ? (int) $id : null;
    }

    private static function daysLabel(int $days): string
    {
        return $days === 0 ? __('Alle datums', 'minomarkt') : sprintf(__('%d dagen', 'minomarkt'), $days);
    }
}
