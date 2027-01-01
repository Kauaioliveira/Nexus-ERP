import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { assertDemoDatabase } from '../src/demo/demo-reset';

describe('Modo demonstracao (e2e)', () => {
  const email = 'visitante@teste.local';
  const password = 'SenhaTeste123';
  const prisma = new PrismaClient();
  let app: INestApplication;
  let userId: string;
  let token: string;

  const as = (req: request.Test) => req.set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const data = { name: 'Visitante', role: Role.ADMIN, passwordHash: await argon2.hash(password) };
    const user = await prisma.user.upsert({
      where: { email },
      update: data,
      create: { email, ...data },
    });
    userId = user.id;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    const res = await request(app.getHttpServer()).post('/v1/auth/login').send({ email, password });
    token = res.body.accessToken;
  });

  afterEach(() => {
    delete process.env.DEMO_MODE;
  });

  afterAll(async () => {
    await app.close();
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it('impede o visitante de mexer em usuarios e dados da empresa', async () => {
    process.env.DEMO_MODE = 'true';
    const server = app.getHttpServer();
    const attempts = [
      () =>
        request(server).post('/v1/users').send({ name: 'Novo', email: 'n@teste.local', password }),
      () => request(server).patch(`/v1/users/${userId}`).send({ password: 'OutraSenha123' }),
      () => request(server).patch('/v1/company-settings').send({ tradeName: 'Outra' }),
    ];
    for (const attempt of attempts) {
      const res = await as(attempt()).expect(403);
      expect(res.body.message).toContain('demonstração');
    }
    await as(request(server).get('/v1/users')).expect(200);
  });

  it('fora da demonstracao, o ADMIN altera os dados da empresa', async () => {
    const req = request(app.getHttpServer()).patch('/v1/company-settings');
    await as(req.send({ tradeName: 'Portuno Loja Demo' })).expect(200);
  });

  it('o reset recusa banco comum, mesmo com DEMO_MODE ligado', async () => {
    await expect(assertDemoDatabase(prisma)).rejects.toThrow('DEMO_MODE');
    process.env.DEMO_MODE = 'true';
    await expect(assertDemoDatabase(prisma)).rejects.toThrow('_demo');
  });
});
