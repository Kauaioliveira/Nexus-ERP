import { connection } from 'next/server';

// Lido a cada requisicao, e nao no build: a mesma imagem serve para a
// demonstracao publica e para a loja de um cliente.
export async function isDemoMode(): Promise<boolean> {
  await connection();
  return process.env.DEMO_MODE === 'true';
}

export const DEMO_ACCOUNTS = {
  admin: 'visitante@portuno.example',
  operator: 'caixa@portuno.example',
} as const;
