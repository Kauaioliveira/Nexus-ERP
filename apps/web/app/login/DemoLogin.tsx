'use client';

import { useActionState } from 'react';
import { demoLoginAction } from '@/actions/auth';
import { FormMessage } from '@/components/ui/FormMessage';

export function DemoLogin() {
  const [state, formAction, pending] = useActionState(demoLoginAction, {});

  return (
    <form action={formAction} className="mt-6 space-y-3">
      <button type="submit" name="account" value="admin" disabled={pending} className="btn-primary w-full py-2.5">
        {pending ? 'Entrando...' : 'Entrar como administrador'}
      </button>
      <button type="submit" name="account" value="operator" disabled={pending} className="btn-secondary w-full py-2.5">
        Entrar como operador de caixa
      </button>
      <FormMessage state={state} />
    </form>
  );
}
