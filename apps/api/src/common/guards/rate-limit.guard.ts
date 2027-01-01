import { ExecutionContext, Injectable, SetMetadata, applyDecorators } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  Throttle,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { Request } from 'express';
import { isDemoMode } from '../../demo/demo-mode';

const ONE_MINUTE = 60_000;
const LOGIN_ROUTE = 'rate-limit:login';

export const REQUESTS_PER_MINUTE = 100;
export const LOGIN_LIMIT_PER_ACCOUNT = 5;
export const LOGIN_LIMIT_PER_IP = 30;

export const rateLimitOptions: ThrottlerModuleOptions = {
  errorMessage: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.',
  throttlers: [
    { name: 'default', ttl: ONE_MINUTE, limit: REQUESTS_PER_MINUTE },
    {
      // Segundo limite, so do login: segura quem testa muitas contas a
      // partir do mesmo endereco.
      name: 'login-ip',
      ttl: ONE_MINUTE,
      limit: LOGIN_LIMIT_PER_IP,
      skipIf: (context: ExecutionContext) =>
        !Reflect.getMetadata(LOGIN_ROUTE, context.getHandler()),
      getTracker: (req) => `ip:${req.ip}`,
    },
  ],
};

// O limite por conta usa IP + e-mail: a loja inteira costuma sair pelo
// mesmo IP, entao so o IP travaria os caixas; so o e-mail deixaria um
// estranho trancar a conta de outra pessoa.
export const LoginRateLimit = () =>
  applyDecorators(
    SetMetadata(LOGIN_ROUTE, true),
    Throttle({
      default: {
        ttl: ONE_MINUTE,
        limit: LOGIN_LIMIT_PER_ACCOUNT,
        getTracker: (req) =>
          `login:${req.ip}:${String(req.body?.email ?? '')
            .trim()
            .toLowerCase()}`,
      },
    }),
  );

// Conta as requisicoes por usuario autenticado e, sem sessao valida, por
// IP. O navegador fala com o servidor do Next, que chama a API: contando
// so pelo IP da conexao, todos os usuarios dividiriam o mesmo limite.
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    super(options, storage, reflector);
  }

  protected async getTracker(req: Request): Promise<string> {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];

    if (scheme === 'Bearer' && token) {
      try {
        // Este guard roda antes da autenticacao. A assinatura e conferida
        // aqui para um token forjado nao ganhar um limite proprio.
        const { sub } = await this.jwtService.verifyAsync<{ sub?: string }>(token, {
          secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        });
        // Na demonstracao, todos os visitantes usam as mesmas contas.
        if (sub) return isDemoMode() ? `user:${sub}:${req.ip}` : `user:${sub}`;
      } catch {
        // Token invalido ou expirado: cai no limite por IP.
      }
    }

    return `ip:${await super.getTracker(req)}`;
  }
}
