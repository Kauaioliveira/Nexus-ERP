# Demonstração pública

Mostra o sistema para interessados e recrutadores sem criar conta para cada um. Usa a mesma
instalação de [PUBLICAR-NO-SERVIDOR.md](PUBLICAR-NO-SERVIDOR.md), com um arquivo a mais.

## O que muda

- A tela de entrada tem dois botões, administrador e operador de caixa, sem senha.
- Um aviso em todas as telas diz que os dados são fictícios e as notas são simuladas.
- Ninguém cria ou altera usuários, nem os dados da empresa emitente.
- Os dados são apagados e recriados ao subir e a cada `DEMO_RESET_HOURS` horas (padrão: 6).
  Quem está navegando continua logado.
- Não há backup.

Durante a recriação as listas aparecem incompletas por alguns segundos, e as notas levam até meio
minuto para aparecer como autorizadas (passam pela SEFAZ simulada, uma a uma).

## Subir

No `.env.prod`, preencha `DOMAIN`, `POSTGRES_PASSWORD`, os dois `JWT_*` e `DEMO_PASSWORD`.
`ADMIN_EMAIL` e `ADMIN_PASSWORD` ficam vazios.

```bash
alias demo='docker compose --env-file .env.prod -f docker-compose.prod.yml -f docker-compose.demo.yml'
demo up -d --build --wait
```

Recriar os dados na hora: `demo restart demo-reset`.

## Separação da loja real

A demonstração tem projeto do Docker, volumes e banco (`portuno_demo`) próprios. O comando que
apaga os dados exige `DEMO_MODE=true` **e** um banco com nome terminado em `_demo`; sem os dois,
ele para antes de apagar. Mesmo assim, não use `DEMO_MODE` na instalação de um cliente.
