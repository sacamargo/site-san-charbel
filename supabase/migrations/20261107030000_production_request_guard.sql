-- Public clients may submit new requests but never set administrative metadata.
drop policy if exists "service_requests_public_insert" on public.service_requests;
create policy "service_requests_public_insert"
  on public.service_requests for insert to anon, authenticated
  with check (
    consentimiento = true
    and length(trim(nombre_solicitante)) >= 2
    and length(trim(telefono)) >= 5
    and length(trim(mensaje)) >= 5
    and estado = 'nueva'
    and notas_admin = ''
    and notificado_gmail = false
    and notificado_en is null
  );
-- Do not grant TRUNCATE to the browser roles: RLS only protects row operations.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
notify pgrst, 'reload schema';
