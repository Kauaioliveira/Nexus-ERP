import { headers } from 'next/headers';

// O navegador nunca fala direto com a API: quem chama e este servidor. Sem
// repassar o IP de quem fez a requisicao, a API contaria o limite de login
// de todos os clientes juntos. X-Real-IP e escrito pelo Caddy, que descarta
// o valor enviado pelo navegador; a API so aceita com TRUST_PROXY.
export function forwardedFor(requestHeaders: Pick<Headers, 'get'>): Record<string, string> {
  const ip = requestHeaders.get('x-real-ip');
  return ip ? { 'X-Forwarded-For': ip } : {};
}

export async function clientIpHeaders(): Promise<Record<string, string>> {
  return forwardedFor(await headers());
}
