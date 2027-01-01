import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { LOGIN_LIMIT_PER_IP, REQUESTS_PER_MINUTE } from '../src/common/guards/rate-limit.guard';

// Todo o trafego do navegador passa pelo servidor do Next, entao a API ve
// um unico IP de origem. Estes testes garantem que o limite conta por
// usuario/cliente, e nao para a loja inteira somada.
describe('Limite de requisicoes (e2e)', () => {
  const password = 'SenhaTeste123';
  const emails = Array.from({ length: 8 }, (_, i) => `limite${i}@teste.local`);
  const prisma = new PrismaClient();
  const previousTrustProxy = process.env.TRUST_PROXY;
  let app: INestApplication;

  const login = (email: string, pass: string, ip: string) =>
    request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: pass });

  async function startApp(trustProxy: string) {
    process.env.TRUST_PROXY = trustProxy;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  }

  beforeAll(async () => {
    const passwordHash = await argon2.hash(password);
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.user.createMany({
      data: emails.map((email) => ({ email, name: email, role: Role.OPERATOR, passwordHash })),
    });
  });

  // Cada teste sobe o proprio app: os contadores ficam em memoria.
  afterEach(() => app.close());

  afterAll(async () => {
    if (previousTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = previousTrustProxy;
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it('deixa varios caixas da mesma loja entrarem no mesmo minuto', async () => {
    await startApp('loopback');
    for (const email of emails) {
      await login(email, password, '203.0.113.10').expect(200);
    }
  });

  it('bloqueia forca bruta contra uma conta, inclusive variando maiusculas', async () => {
    await startApp('loopback');
    for (let i = 0; i < 5; i++) {
      await login(emails[0], 'SenhaErrada1', '203.0.113.10').expect(401);
    }
    await login(emails[0].toUpperCase(), 'SenhaErrada1', '203.0.113.10').expect(429);
    // O dono da conta, em outro endereco, nao fica trancado para fora.
    await login(emails[0], password, '203.0.113.20').expect(200);
  });

  it('bloqueia quem testa muitas contas a partir do mesmo IP', async () => {
    await startApp('loopback');
    for (let i = 0; i < LOGIN_LIMIT_PER_IP; i++) {
      await login(`inexistente${i}@teste.local`, 'SenhaErrada1', '203.0.113.30').expect(401);
    }
    await login('outra@teste.local', 'SenhaErrada1', '203.0.113.30').expect(429);
    await login(emails[0], password, '203.0.113.31').expect(200);
  });

  it('conta as requisicoes por usuario autenticado', async () => {
    await startApp('loopback');
    const [first, second] = await Promise.all(
      emails.slice(0, 2).map(async (email) => {
        const res = await login(email, password, '203.0.113.10').expect(200);
        return res.body.accessToken as string;
      }),
    );
    const me = (token: string) =>
      request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('X-Forwarded-For', '203.0.113.10')
        .set('Authorization', `Bearer ${token}`);

    for (let i = 0; i < REQUESTS_PER_MINUTE; i++) await me(first).expect(200);
    await me(first).expect(429);
    await me(second).expect(200);
  });

  it('nao cria um limite novo para cada token invalido', async () => {
    await startApp('loopback');
    const forged = (i: number) =>
      request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('X-Forwarded-For', '203.0.113.40')
        .set('Authorization', `Bearer falso.${i}.token`);

    for (let i = 0; i < REQUESTS_PER_MINUTE; i++) await forged(i).expect(401);
    await forged(REQUESTS_PER_MINUTE).expect(429);
  });

  it('ignora X-Forwarded-For quando nenhum proxy e confiavel', async () => {
    await startApp('');
    for (let i = 0; i < LOGIN_LIMIT_PER_IP; i++) {
      await login(`inexistente${i}@teste.local`, 'SenhaErrada1', `198.51.100.${i}`).expect(401);
    }
    await login('outra@teste.local', 'SenhaErrada1', '198.51.100.200').expect(429);
  });
});
