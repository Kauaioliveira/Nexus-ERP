import { PrismaClient } from '@prisma/client';
import { isDemoMode } from './demo-mode';

const KEPT_TABLES = ['_prisma_migrations', 'users', 'refresh_tokens'];

// O reset apaga tudo. Exige DEMO_MODE e tambem um banco com nome terminado
// em "_demo": ligar a variavel por engano na loja de um cliente nao basta.
export async function assertDemoDatabase(prisma: PrismaClient): Promise<void> {
  if (!isDemoMode()) throw new Error('O reset so roda com DEMO_MODE=true.');
  const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (!name.endsWith('_demo')) {
    throw new Error(`O reset so roda em banco com nome terminado em "_demo" (atual: ${name}).`);
  }
}

// Mantem usuarios e sessoes, para nao derrubar quem esta navegando.
export async function clearBusinessData(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables WHERE schemaname = current_schema()`;
  const names = tables.filter(({ name }) => !KEPT_TABLES.includes(name)).map(({ name }) => name);
  // Sem CASCADE: se uma tabela mantida passar a depender de uma apagada, o
  // comando falha em vez de levar os usuarios junto.
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${names.map((name) => `"${name}"`).join(', ')} RESTART IDENTITY`,
  );
}
