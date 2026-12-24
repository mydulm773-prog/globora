-- Accept only verified, settled revenue events; make provider references idempotent.
create unique index if not exists radin_earnings_source_idempotency_uidx
  on globoradin.earnings_ledger(source_type, source_reference)
  where source_reference is not null;

-- Revenue must enter through a server-side verified provider webhook.
-- Browser-authenticated users must never write or modify ledger balances.
revoke all on table globoradin.earnings_ledger from anon, authenticated;
grant select on table globoradin.earnings_ledger to authenticated;

comment on table globoradin.earnings_ledger is
  'Immutable revenue ledger. Insertions are restricted to trusted server-side settlement integrations; authenticated users may read only their own rows via RLS.';
