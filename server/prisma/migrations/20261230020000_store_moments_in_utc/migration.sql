-- Prisma writes and reads every moment as if the connection was in UTC. It used
-- the time zone of the server instead, so 09:00 in Argentina was stored as
-- 12:00. Reading it had the opposite mistake, which hid it. Now the API opens
-- its connections in UTC, and this moves what was already stored.
--
-- Where the server was already in UTC nothing changes. Changing the type, even
-- to the same one, moves every row at once: with an UPDATE an appointment could
-- overlap another one that was not moved yet.
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT
      table_name,
      string_agg(
        format(
          'ALTER COLUMN %1$I TYPE timestamptz USING (%1$I AT TIME ZONE current_setting(''TimeZone'')) AT TIME ZONE ''UTC''',
          column_name
        ),
        ', '
      ) AS changes
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND data_type = 'timestamp with time zone'
      AND table_name NOT IN ('_prisma_migrations', 'audit_logs')
    GROUP BY table_name
  LOOP
    EXECUTE format('ALTER TABLE %I %s', target.table_name, target.changes);
  END LOOP;
END;
$$;
