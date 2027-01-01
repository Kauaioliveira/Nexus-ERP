'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACCESS_TOKEN_COOKIE, AUTH_COOKIE_OPTIONS, REFRESH_TOKEN_COOKIE } from '@/lib/constants';
import { clientIpHeaders } from '@/lib/client-ip';
import { DEMO_ACCOUNTS, isDemoMode } from '@/lib/demo';
import { ActionState } from '@/lib/types';

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export async function loginAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { error: 'Informe e-mail e senha.' };
  }

  return signIn(email, password);
}

// Entrada sem cadastro da demonstracao publica. A senha fica so no servidor.
export async function demoLoginAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const password = process.env.DEMO_PASSWORD;
  if (!(await isDemoMode()) || !password) {
    return { error: 'A demonstração não está disponível.' };
  }

  const account = formData.get('account') === 'operator' ? 'operator' : 'admin';
  return signIn(DEMO_ACCOUNTS[account], password);
}

async function signIn(email: string, password: string): Promise<ActionState> {
  const response = await fetch(`${process.env.API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await clientIpHeaders()) },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}) as { message?: string });
    return {
      error:
        typeof body.message === 'string'
          ? body.message
          : 'Não foi possível entrar. Verifique suas credenciais.',
    };
  }

  const data = (await response.json()) as LoginResponse;

  const cookieStore = await cookies();
  cookieStore.set(ACCESS_TOKEN_COOKIE, data.accessToken, AUTH_COOKIE_OPTIONS);
  cookieStore.set(REFRESH_TOKEN_COOKIE, data.refreshToken, AUTH_COOKIE_OPTIONS);

  redirect('/dashboard');
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  if (refreshToken) {
    await fetch(`${process.env.API_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await clientIpHeaders()) },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    }).catch(() => undefined);
  }

  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
  redirect('/login');
}
