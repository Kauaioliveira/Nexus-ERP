import { CanActivate, ForbiddenException, Injectable, UseGuards } from '@nestjs/common';
import { isDemoMode } from './demo-mode';

@Injectable()
class BlockedInDemoGuard implements CanActivate {
  canActivate(): boolean {
    if (isDemoMode()) {
      throw new ForbiddenException('Esta alteração está desligada na demonstração.');
    }
    return true;
  }
}

// Os visitantes dividem as mesmas contas: sem isto, um deles trocaria a
// senha ou os dados da empresa para todos os outros.
export const BlockedInDemo = () => UseGuards(BlockedInDemoGuard);
