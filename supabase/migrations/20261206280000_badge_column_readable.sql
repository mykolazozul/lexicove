-- The verified badge (20261206170000) is shown next to people's names, like `verified`, but its
-- column was never granted. profiles only grants listed columns, so any select that asked for it
-- failed whole: chat authors stayed loading placeholders. It's a public cosmetic, so grant it.
grant select (verified_badge) on public.profiles to authenticated;
