import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, patch, post } from '../lib/api';
import { Button, Card, ErrorBox, Field, Input, PageHeader, Spinner } from '../components/ui';

interface Profile {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  role?: string;
  mfaEnabled?: boolean;
}

export default function Account() {
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['me'], queryFn: () => get<Profile>('/auth/me') });
  const [form, setForm] = useState<Profile | null>(null);
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [msg, setMsg] = useState('');

  const p = profile.data;
  const values = form ?? p ?? null;

  const saveProfile = useMutation({
    mutationFn: () => patch<Profile>('/auth/me', {
      username: values?.username,
      firstName: values?.firstName,
      lastName: values?.lastName,
      email: values?.email || undefined,
      phone: values?.phone || undefined,
    }),
    onSuccess: () => {
      setMsg('Profil mis à jour.');
      setForm(null);
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });

  const changePwd = useMutation({
    mutationFn: () => post('/auth/change-password', { currentPassword: pwd.currentPassword, newPassword: pwd.newPassword }),
    onSuccess: () => {
      setMsg('Mot de passe modifié — vos autres sessions ont été fermées.');
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
    },
  });

  const onProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    saveProfile.mutate();
  };

  const onPwdSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pwd.newPassword !== pwd.confirm) return;
    setMsg('');
    changePwd.mutate();
  };

  if (profile.isLoading || !values) return <Spinner />;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Mon compte" subtitle="Profil et sécurité de votre session" />
      {msg && <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3">{msg}</div>}
      <ErrorBox error={saveProfile.error ?? changePwd.error} />

      <Card className="p-6 mb-4">
        <h2 className="text-base font-bold text-immuniq-navy mb-4">Informations du compte</h2>
        <form onSubmit={onProfileSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nom d'utilisateur">
              <Input value={values.username} onChange={(e) => setForm({ ...values, username: e.target.value })} required />
            </Field>
            <Field label="Rôle">
              <Input value={values.role ?? ''} disabled />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prénom"><Input value={values.firstName} onChange={(e) => setForm({ ...values, firstName: e.target.value })} required /></Field>
            <Field label="Nom"><Input value={values.lastName} onChange={(e) => setForm({ ...values, lastName: e.target.value })} required /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email"><Input type="email" value={values.email ?? ''} onChange={(e) => setForm({ ...values, email: e.target.value })} /></Field>
            <Field label="Téléphone"><Input value={values.phone ?? ''} onChange={(e) => setForm({ ...values, phone: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saveProfile.isPending}>Enregistrer</Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold text-immuniq-navy mb-1">Changer le mot de passe</h2>
        <p className="text-xs text-muted mb-4">Les autres appareils connectés seront déconnectés.</p>
        <form onSubmit={onPwdSubmit} className="space-y-3">
          <Field label="Mot de passe actuel">
            <Input type="password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nouveau mot de passe (min. 10)">
              <Input type="password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} required minLength={10} />
            </Field>
            <Field label="Confirmer">
              <Input type="password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} required minLength={10} />
            </Field>
          </div>
          {pwd.confirm && pwd.newPassword !== pwd.confirm && (
            <p className="text-xs text-danger">Les deux mots de passe ne correspondent pas.</p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={changePwd.isPending || pwd.newPassword !== pwd.confirm}>Changer le mot de passe</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
