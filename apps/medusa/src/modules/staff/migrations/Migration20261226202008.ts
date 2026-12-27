import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261226202008 extends Migration {
    override async up(): Promise<void> {
        this.addSql(`
            create or replace function "keep_action_log"() returns trigger
            language plpgsql as $$
            begin
                if tg_op = 'TRUNCATE' then
                    raise exception 'The action log cannot be emptied'
                        using errcode = 'insufficient_privilege';
                end if;
                if old."time" > now() - interval '7 years' then
                    raise exception 'A row of the action log stays unchanged for 7 years'
                        using errcode = 'insufficient_privilege';
                end if;
                if tg_op = 'DELETE' then
                    return old;
                end if;
                return new;
            end
            $$;
        `);
        this.addSql(`
            create trigger "action_log_keep_rows"
            before update or delete on "action_log"
            for each row execute function "keep_action_log"();
        `);
        this.addSql(`
            create trigger "action_log_keep_table"
            before truncate on "action_log"
            for each statement execute function "keep_action_log"();
        `);
    }

    override async down(): Promise<void> {
        this.addSql(
            'drop trigger if exists "action_log_keep_table" on "action_log";',
        );
        this.addSql(
            'drop trigger if exists "action_log_keep_rows" on "action_log";',
        );
        this.addSql('drop function if exists "keep_action_log"();');
    }
}
