<?php

declare(strict_types=1);

namespace App\Forms\Admin;

use App\Admin\Screen\PlainText;
use App\Forms\FormControl;
use App\Forms\FormEntryCriteria;
use App\Forms\FormEntryOperation;
use App\Forms\FormEntryStore;
use App\Forms\FormKind;
use App\Forms\FormSubmission;
use App\ThirdParty\Newsletter\SignupQueue;
use App\ThirdParty\Newsletter\SignupStorageUnavailable;

final class FormEntriesTable extends \WP_List_Table
{
    public const string SELECTION = 'inzending';

    private const int PER_PAGE = 20;

    private const int PREVIEW_LENGTH = 90;

    public function __construct(private readonly FormEntryStore $store, private readonly FormEntriesView $view, private readonly SignupQueue $signups = new SignupQueue())
    {
        parent::__construct(['singular' => self::SELECTION, 'plural' => 'inzendingen', 'ajax' => false]);
    }

    public function prepare_items(): void
    {
        $kind = FormKind::fromField($_GET[FormEntriesPage::KIND] ?? null);
        $search = $_GET['s'] ?? '';
        $page = $this->store->page(new FormEntryCriteria(
            kinds: $kind !== null ? [$kind] : FormKind::cases(),
            status: $this->view->status(),
            filter: $this->view->filter(),
            search: is_string($search) ? trim(wp_unslash($search)) : '',
            page: $this->get_pagenum() - 1,
            perPage: self::PER_PAGE,
        ));
        $this->items = $page->entries;
        $this->_column_headers = [$this->get_columns(), [], [], 'sender'];
        $this->set_pagination_args(['total_items' => $page->total, 'per_page' => self::PER_PAGE]);
    }

    /**
     * @return array<string, string>
     */
    public function get_columns(): array
    {
        return [
            'cb' => '<input type="checkbox">',
            'sender' => __('Afzender', 'minomarkt'),
            'kind' => __('Formulier', 'minomarkt'),
            'message' => __('Bericht', 'minomarkt'),
            'state' => __('Status', 'minomarkt'),
            'submitted' => __('Ingestuurd', 'minomarkt'),
        ];
    }

    public function no_items(): void
    {
        esc_html_e('Er zijn geen aanvragen in dit overzicht.', 'minomarkt');
    }

    /**
     * @return array<string, string>
     */
    protected function get_views(): array
    {
        $views = [];
        foreach (FormEntriesView::cases() as $view) {
            $count = $this->store->count(new FormEntryCriteria(FormKind::cases(), $view->status(), $view->filter()));
            $views[$view->value] = sprintf(
                '<a href="%s"%s>%s <span class="count">(%d)</span></a>',
                esc_url(FormEntriesPage::url([FormEntriesPage::VIEW => $view->value])),
                $view === $this->view ? ' class="current" aria-current="page"' : '',
                esc_html($view->label()),
                $count,
            );
        }

        return $views;
    }

    /**
     * @return array<string, string>
     */
    protected function get_bulk_actions(): array
    {
        $operations = match ($this->view) {
            FormEntriesView::Doubtful => [FormEntryOperation::Restore, FormEntryOperation::Spam, FormEntryOperation::Trash],
            FormEntriesView::Spam => [FormEntryOperation::Restore, FormEntryOperation::Trash],
            FormEntriesView::Trash => [FormEntryOperation::Restore, FormEntryOperation::Delete],
            default => [FormEntryOperation::Read, FormEntryOperation::Unread, FormEntryOperation::Spam, FormEntryOperation::Trash],
        };

        return array_column(array_map(static fn (FormEntryOperation $operation): array => [$operation->value, $operation->label()], $operations), 1, 0);
    }

    protected function extra_tablenav($which): void
    {
        if ($which !== 'top') {
            return;
        }

        $current = FormKind::fromField($_GET[FormEntriesPage::KIND] ?? null);
        echo '<div class="alignleft actions"><select name="' . esc_attr(FormEntriesPage::KIND) . '" aria-label="' . esc_attr__('Formulier', 'minomarkt') . '">';
        printf('<option value="">%s</option>', esc_html__('Alle formulieren', 'minomarkt'));
        foreach (FormKind::cases() as $kind) {
            printf('<option value="%d"%s>%s</option>', $kind->value, $kind === $current ? ' selected' : '', esc_html($kind->title()));
        }
        echo '</select>';
        submit_button(__('Filteren', 'minomarkt'), '', 'filter_action', false);
        echo '</div>';
    }

    /**
     * @param FormSubmission $item
     */
    public function single_row($item): void
    {
        printf('<tr%s>', $item->isRead ? '' : ' style="font-weight:600"');
        $this->single_row_columns($item);
        echo '</tr>';
    }

    /**
     * @param FormSubmission $item
     */
    protected function column_cb($item): string
    {
        return sprintf(
            '<label class="screen-reader-text" for="cb-%1$d">%2$s</label><input type="checkbox" id="cb-%1$d" name="%3$s[]" value="%1$d">',
            $item->entryId,
            esc_html(sprintf(__('Selecteer aanvraag %d', 'minomarkt'), $item->entryId)),
            esc_attr(self::SELECTION),
        );
    }

    protected function column_sender(FormSubmission $item): string
    {
        return sprintf('<a class="row-title" href="%s">%s</a>', esc_url($item->entryAdminUrl()), esc_html($item->sender()))
            . $this->row_actions(['view' => sprintf('<a href="%s">%s</a>', esc_url($item->entryAdminUrl()), esc_html__('Bekijken', 'minomarkt'))]);
    }

    protected function column_kind(FormSubmission $item): string
    {
        return esc_html($item->title());
    }

    protected function column_message(FormSubmission $item): string
    {
        return esc_html(PlainText::truncate($item->first(FormControl::Textarea) ?? '', self::PREVIEW_LENGTH));
    }

    protected function column_state(FormSubmission $item): string
    {
        if ($item->kind === FormKind::Newsletter) {
            try {
                return esc_html($this->signups->status($item->entryId)?->label() ?? '');
            } catch (SignupStorageUnavailable $error) {
                error_log($error->getMessage());

                return esc_html__('Onbekend', 'minomarkt');
            }
        }

        return esc_html($item->workflow->handled ? __('Afgehandeld', 'minomarkt') : __('Nog af te handelen', 'minomarkt'));
    }

    protected function column_submitted(FormSubmission $item): string
    {
        return esc_html(PlainText::dateTime($item->submittedAt));
    }
}
