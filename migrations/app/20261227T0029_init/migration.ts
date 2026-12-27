#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2de8915815862c0a2a102d84d771e2455c2a6d3b4a3563418f90f8ba74666e42/contract';
import endContract from '../../snapshots/2de8915815862c0a2a102d84d771e2455c2a6d3b4a3563418f90f8ba74666e42/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey, rawSql,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'item',
        columns: [
          col('completed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_profile',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('display_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'item',
        index: 'item_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'item',
        foreignKey: {
          name: 'item_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'user_profile', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'item' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'user_profile' }),
      this.createRlsPolicy({
        schema: 'public',
        table: 'item',
        policy: {
          naming: { kind: 'wire', prefix: 'item_select_own', hash: '355dffee' },
          tableName: 'item',
          namespaceId: 'public',
          operation: 'select',
          roles: ['authenticated'],
          using: sql`(select auth.uid()) = user_id`,
          permissive: true,
        },
      }),
      this.createRlsPolicy({
        schema: 'public',
        table: 'user_profile',
        policy: {
          naming: { kind: 'wire', prefix: 'user_profile_select_own', hash: '7584fdd8' },
          tableName: 'user_profile',
          namespaceId: 'public',
          operation: 'select',
          roles: ['authenticated'],
          using: sql`(select auth.uid()) = id`,
          permissive: true,
        },
      }),

			rawSql({
				id: "supabase.user_profile_auth_fkey",
				label: "Delete the profile when its auth.users row is deleted",
				operationClass: "additive",
				target: { id: "postgres" },
				precheck: [
					{
						description: "foreign key does not exist",
						sql: `SELECT NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_profile_id_fkey' AND conrelid = 'public.user_profile'::regclass)`,
					},
				],
				execute: [
					{
						description: "add foreign key to auth.users",
						sql: "ALTER TABLE public.user_profile ADD CONSTRAINT user_profile_id_fkey FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE",
					},
				],
				postcheck: [
					{
						description: "foreign key exists",
						sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_profile_id_fkey' AND conrelid = 'public.user_profile'::regclass)`,
					},
				],
			}),

			// Row-level security picks the rows, grants pick the operations. Browsers may read their own
			// rows and nothing else, because writes go through the server. `anon` gets nothing.
			rawSql({
				id: "supabase.grants",
				label: "Limit what the Data API can do",
				operationClass: "additive",
				target: { id: "postgres" },
				precheck: [],
				execute: [
					{
						description: "keep new tables private until a migration grants access",
						sql: `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated`,
					},
					{
						// Postgres lets everyone call a new function, and a revoke for one schema can't undo that.
						description: "keep new functions private until a migration grants access",
						sql: "ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM public",
					},
					{
						description: "drop the grants Supabase may have added by itself",
						sql: "REVOKE ALL ON public.user_profile, public.item FROM anon, authenticated",
					},
					{
						description: "let signed-in users read",
						sql: "GRANT SELECT ON public.user_profile, public.item TO authenticated",
					},
					{
						description: "let the admin client read and write",
						sql: "GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profile, public.item TO service_role",
					},
				],
				postcheck: [
					{
						// has_table_privilege() with a list is true when ANY of them is held. That is right
						// after NOT, but a grant needs one call per privilege.
						description: "grants are in place",
						sql: `SELECT bool_and(
  has_table_privilege('authenticated', t, 'SELECT')
  AND NOT has_table_privilege('authenticated', t, 'INSERT, UPDATE, DELETE, TRUNCATE')
  AND NOT has_table_privilege('anon', t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
  AND has_table_privilege('service_role', t, 'SELECT')
  AND has_table_privilege('service_role', t, 'INSERT')
  AND has_table_privilege('service_role', t, 'UPDATE')
  AND has_table_privilege('service_role', t, 'DELETE')
) FROM unnest(ARRAY['public.item', 'public.user_profile']) AS t`,
					},
					{
						description: "new functions are private",
						sql: `SELECT EXISTS (
  SELECT 1 FROM pg_default_acl
  WHERE defaclrole = current_user::regrole AND defaclnamespace = 0 AND defaclobjtype = 'f'
  AND NOT EXISTS (SELECT 1 FROM aclexplode(defaclacl) WHERE grantee = 0)
)`,
					},
				],
			}),

			rawSql({
				id: "supabase.sync_user_profile",
				label: "Keep user_profile in step with auth.users",
				operationClass: "additive",
				target: { id: "postgres" },
				precheck: [
					{
						// Phone and anonymous users have none. Make email optional in the contract to keep them.
						description: "every existing user has an email address",
						sql: "SELECT NOT EXISTS (SELECT 1 FROM auth.users WHERE email IS NULL)",
					},
				],
				execute: [
					{
						description: "create trigger function",
						sql: `CREATE OR REPLACE FUNCTION public.sync_user_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.user_profile (id, email)
  VALUES (new.id, new.email)
  ON CONFLICT (id) DO UPDATE SET email = excluded.email, updated_at = now();
  RETURN new;
END;
$$`,
					},
					{
						description: "keep the function out of the Data API",
						sql: "REVOKE EXECUTE ON FUNCTION public.sync_user_profile() FROM public, anon, authenticated",
					},
					{
						description: "create trigger",
						sql: `CREATE OR REPLACE TRIGGER on_auth_user_changed
AFTER INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_user_profile()`,
					},
					{
						description: "create the profiles of users who were here first",
						sql: `INSERT INTO public.user_profile (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO NOTHING`,
					},
				],
				postcheck: [
					{
						description: "trigger exists",
						sql: `SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_changed' AND tgrelid = 'auth.users'::regclass)`,
					},
					{
						description: "every user has a profile",
						sql: "SELECT NOT EXISTS (SELECT id FROM auth.users EXCEPT SELECT id FROM public.user_profile)",
					},
				],
			}),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
