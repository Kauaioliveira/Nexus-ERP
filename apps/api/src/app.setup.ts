import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import helmet from 'helmet';

// Configuracao global da aplicacao, compartilhada entre o main.ts e os
// testes e2e (para os testes rodarem com exatamente as mesmas regras).
export function configureApp(app: INestApplication): INestApplication {
  // Atras do Next e do Caddy, o IP do cliente chega em X-Forwarded-For. So
  // e aceito quando TRUST_PROXY diz quais enderecos sao proxies nossos:
  // confiar sempre deixaria qualquer um forjar o IP e fugir do rate limit.
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);
  }

  app.use(helmet());
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:3000',
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  return app;
}
