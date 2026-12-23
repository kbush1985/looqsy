import { ActionForm } from '@/components/action-form';
import { Field, inputCls } from '@/components/fields';
import { saveName } from '@/app/account/actions';

export function NameInput({ name, hint }: { name: string | null; hint?: string }) {
  return (
    <Field label="Your first and last name" hint={hint}>
      <input name="name" defaultValue={name ?? ''} required minLength={2} maxLength={80} autoComplete="name" className={inputCls} />
    </Field>
  );
}

export function NameForm({ name }: { name: string | null }) {
  return (
    <ActionForm action={saveName} submitLabel="Save name" okMessage="Saved.">
      <NameInput name={name} hint="Stylists see this name on your booking requests." />
    </ActionForm>
  );
}
