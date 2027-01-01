import type { Metadata } from 'next';
import { isDemoMode } from '@/lib/demo';
import { DemoLogin } from './DemoLogin';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage() {
  const demo = await isDemoMode();

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 font-bold">P</span>
          <span className="text-lg font-semibold">Portuno ERP</span>
        </div>
        <div className="space-y-4">
          <h2 className="text-3xl font-semibold leading-tight">
            Vendas, estoque, compras e financeiro da sua loja num só lugar.
          </h2>
          <ul className="space-y-2 text-sm text-white/70">
            <li>PDV com leitor de código de barras e venda a prazo</li>
            <li>Contas a pagar e a receber com fluxo de caixa</li>
            <li>Pedidos de compra com custo médio automático</li>
            <li>Emissão de NF-e integrada</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">Portuno ERP · projeto open source (MIT)</p>
      </div>
      <div className="flex items-center justify-center bg-slate-50 px-4">
        <div className="card w-full max-w-sm p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Entrar</h1>
          <p className="mt-1 text-sm text-slate-500">
            {demo
              ? 'Escolha um perfil para conhecer o sistema. Não precisa de cadastro.'
              : 'Use a conta criada pelo administrador da loja.'}
          </p>
          {demo ? <DemoLogin /> : <LoginForm />}
        </div>
      </div>
    </main>
  );
}
