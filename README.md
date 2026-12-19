# Fastify + TypeScript + Zod + Swagger

[![CI](https://github.com/RannyZyzz/fastify-swagger-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/RannyZyzz/fastify-swagger-starter/actions/workflows/ci.yml)

Template de API em Node.js para usar como base de portfólio ou como ponto de partida de um serviço novo. O contrato é validado com Zod, a documentação OpenAPI sai das próprias rotas e a aplicação já nasce com testes, CI e uma imagem Docker enxuta.

## Stack

- [Node.js 22](https://nodejs.org/) (LTS)
- [Fastify 5](https://fastify.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Zod 4](https://zod.dev/) com [fastify-type-provider-zod](https://github.com/turkerdev/fastify-type-provider-zod)
- OpenAPI via [`@fastify/swagger`](https://github.com/fastify/fastify-swagger) e [`@fastify/swagger-ui`](https://github.com/fastify/fastify-swagger-ui)
- [`@fastify/helmet`](https://github.com/fastify/fastify-helmet) e [`@fastify/rate-limit`](https://github.com/fastify/fastify-rate-limit)

## O que já vem pronto

- `buildApp()` separado do `listen`, para testar com `app.inject` sem subir porta
- `GET /health` com status e uptime
- `POST /users` respondendo `201` com o usuário criado e `409` quando o e-mail já existe
- validação de entrada com resposta `400` em formato estável
- handler global para erro de validação (`400`) e erro inesperado (`500`, sem vazar detalhe interno)
- desligamento em `SIGINT` e `SIGTERM`
- variáveis `PORT`, `HOST`, `CORS_ORIGIN` e limite de taxa validadas com Zod
- workflow de CI, Dockerfile multi-stage e licença MIT

Os usuários ficam em memória e somem quando o processo reinicia. É de propósito: o exemplo não depende de banco.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior

## Uso local

```bash
git clone https://github.com/RannyZyzz/fastify-swagger-starter.git
cd fastify-swagger-starter
npm ci
cp .env.example .env
npm run dev
```

- API: http://localhost:3333
- Saúde: http://localhost:3333/health
- Documentação: http://localhost:3333/docs

`npm run dev` lê o arquivo `.env` quando ele existe. Variáveis já exportadas no shell têm prioridade.

## Scripts

| Script | O que faz |
| --- | --- |
| `npm run dev` | Sobe o servidor em modo watch |
| `npm run build` | Compila `src/` para `dist/` |
| `npm start` | Roda o build com `node dist/server.js` |
| `npm run typecheck` | Checa os tipos sem emitir arquivo |
| `npm test` | Roda os testes de integração |

Produção, depois do build:

```bash
npm run build
npm start
```

## Variáveis de ambiente

O arquivo [`.env.example`](./.env.example) lista os valores padrão. A validação está em `src/env.ts`.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `PORT` | `3333` | Porta HTTP |
| `HOST` | `0.0.0.0` | Interface de bind |
| `CORS_ORIGIN` | `*` | `*` ou origens `http(s)` separadas por vírgula |
| `RATE_LIMIT_MAX` | `100` | Requisições permitidas por janela |
| `RATE_LIMIT_TIME_WINDOW` | `1 minute` | Janela do limite (`1 minute`, `10 seconds` ou milissegundos) |

`/health` e `/docs` ficam fora do rate limit para a checagem de saúde e a UI do Swagger não disputarem cota com a API.

## Endpoints

### `GET /health`

```json
{
  "status": "ok",
  "uptime": 12.34
}
```

### `GET /users`

Lista os usuários cadastrados neste processo.

### `POST /users`

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com"
}
```

- `201 Created` com `id`, `name` e `email`
- `400 Bad Request` quando o corpo não passa no Zod
- `409 Conflict` quando o e-mail já foi cadastrado (comparação sem diferenciar maiúsculas)

O contrato completo, com os schemas de resposta, está em http://localhost:3333/docs.

## Testes

```bash
npm test
```

Os testes usam `node:test` com `tsx` e exercitam a aplicação pela `app.inject`, sem abrir porta. O arquivo `.env` local é ignorado quando `NODE_ENV=test`.

Também dá para conferir tipos, build e auditoria:

```bash
npm run typecheck
npm run build
npm audit
```

## Docker

A imagem final usa Node 22 Alpine, dependências de produção e o usuário `node` (não-root).

```bash
docker build -t fastify-swagger-starter .
docker run --rm -p 3333:3333 fastify-swagger-starter
```

Para trocar origem e limite:

```bash
docker run --rm -p 3333:3333 \
  -e CORS_ORIGIN=http://localhost:5173 \
  -e RATE_LIMIT_MAX=100 \
  -e RATE_LIMIT_TIME_WINDOW="1 minute" \
  fastify-swagger-starter
```

A documentação continua em http://localhost:3333/docs.

## CI

O workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) roda em pull requests e em pushes na `master`:

1. `npm ci`
2. `npm run typecheck`
3. `npm run build`
4. `npm test`

## Estrutura

```
├── src/
│   ├── app.ts        # buildApp: plugins, Swagger e rotas
│   ├── server.ts     # listen, erro de bind e graceful shutdown
│   ├── env.ts        # validação das variáveis de ambiente
│   ├── routes.ts     # / , /health e /users
│   ├── schemas.ts    # schemas Zod compartilhados
│   ├── errors.ts     # handler global de erros
│   └── types.ts      # instância do Fastify com Zod
├── test/             # testes de integração
├── Dockerfile
└── .github/workflows/ci.yml
```

## Licença

MIT © Ranniêr Reis. Veja [LICENSE](./LICENSE).
