import { isDemoMode } from '@/lib/demo';

export async function DemoBanner() {
  if (!(await isDemoMode())) return null;

  return (
    <div
      role="note"
      className="no-print border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950"
    >
      <strong>Demonstração.</strong> Todos os dados são fictícios e as notas fiscais são simuladas, sem
      valor fiscal. Não digite dados reais: outros visitantes veem o que você cadastrar, e tudo é
      apagado periodicamente.
    </div>
  );
}
