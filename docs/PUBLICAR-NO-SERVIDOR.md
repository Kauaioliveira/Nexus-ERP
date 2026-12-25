# Publicar num servidor

Sobe tudo num servidor só (VPS), com HTTPS, banco fechado para a internet e backup diário.
Usa `docker-compose.prod.yml`. O `docker-compose.yml` da raiz é só para desenvolvimento:
ele publica a porta do banco com senha padrão e não deve ir para um servidor.

> As notas fiscais continuam **simuladas** e não têm valor fiscal.

## O que você precisa

- Servidor Linux com Docker e 4 GB de RAM (o build do site é o que mais consome).
- Portas 80 e 443 abertas. Nenhuma outra além do SSH.
- Um domínio com registro `A` apontando para o IP do servidor.

## Subir

```bash
git clone https://github.com/Kauaioliveira/Nexus-ERP.git && cd Nexus-ERP
cp .env.prod.example .env.prod && chmod 600 .env.prod
nano .env.prod                      # preencha; segredos com: openssl rand -hex 32

alias erp='docker compose --env-file .env.prod -f docker-compose.prod.yml'
erp up -d --build --wait
erp run --rm create-admin           # cria o primeiro administrador
```

Abra `https://SEU-DOMINIO`, entre com o administrador e apague `ADMIN_PASSWORD` do
`.env.prod`. Rodar `create-admin` de novo redefine a senha desse usuário.

O certificado HTTPS sai sozinho (Let's Encrypt) quando o domínio já aponta para o servidor.

## Atualizar

```bash
erp run --rm backup once
git pull && erp up -d --build --wait
```

## Backup

- Um ao subir e outro a cada 24 h, em `backups/`, guardados por `BACKUP_KEEP_DAYS` dias.
- `erp ps` mostra o serviço `backup` como `unhealthy` se o último tiver mais de 25 h.
- **Copie para fora do servidor.** Se a máquina se perder, os backups dela vão junto. Do seu
  computador: `scp -r usuario@servidor:Nexus-ERP/backups .`
- Os arquivos têm dados de clientes. Guarde em lugar com acesso restrito.

Restaurar substitui os dados atuais (o script pede confirmação e guarda o estado atual antes):

```bash
sh deploy/restore.sh backups/nexus-AAAAMMDD-HHMMSS.dump
```

## Com a Cloudflare na frente

Preencha `TRUSTED_PROXIES` com as [faixas de IP dela](https://www.cloudflare.com/ips),
separadas por espaço, e use o modo SSL **Full (strict)**. Sem isso o sistema enxerga o IP da
Cloudflare no lugar do cliente, e o limite de login por IP passa a ser dividido entre lojas.

## Limite de acesso

| Limite | Conta por | Por minuto |
| --- | --- | --- |
| Login | IP + e-mail | 5 |
| Login | IP | 30 |
| Cada rota da API, com sessão | usuário | 100 |
| Cada rota da API, sem sessão | IP | 100 |
