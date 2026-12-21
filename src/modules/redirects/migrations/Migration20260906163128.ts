import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260906163128 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "not_found_path" drop constraint if exists "not_found_path_path_unique";`);
    this.addSql(`create table if not exists "not_found_path" ("id" text not null, "path" text not null, "daily_counts" jsonb not null, "first_seen" timestamptz not null, "last_seen" timestamptz not null, "referrer_hostname" text null, "state" text check ("state" in ('open', 'ignored', 'resolved')) not null default 'open', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "not_found_path_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_not_found_path_path_unique" ON "not_found_path" ("path") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_not_found_path_deleted_at" ON "not_found_path" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_not_found_path_last_seen" ON "not_found_path" ("last_seen") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_not_found_path_state_last_seen" ON "not_found_path" ("state", "last_seen") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "not_found_path" cascade;`);
  }

}
