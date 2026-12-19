import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { buildApp, type BuildAppOptions } from "../src/app.js"

type App = Awaited<ReturnType<typeof buildApp>>

async function withApp(run: (app: App) => Promise<void>, options: BuildAppOptions = { logger: false }): Promise<void> {
    const app = await buildApp(options)

    try {
        await run(app)
    } finally {
        await app.close()
    }
}

describe("API", () => {
    it("GET /health retorna status e uptime", async () => {
        await withApp(async (app) => {
            const response = await app.inject({ method: "GET", url: "/health" })
            assert.equal(response.statusCode, 200)
            assert.equal(response.headers["x-content-type-options"], "nosniff")

            const body = response.json() as { status: string, uptime: number }
            assert.equal(body.status, "ok")
            assert.equal(typeof body.uptime, "number")
            assert.ok(body.uptime >= 0)
        })
    })

    it("POST /users cria um usuário e responde 201", async () => {
        await withApp(async (app) => {
            const response = await app.inject({
                method: "POST",
                url: "/users",
                payload: {
                    name: "Ada Lovelace",
                    email: "ada@example.com",
                },
            })

            assert.equal(response.statusCode, 201)
            const body = response.json() as { id: string, name: string, email: string }
            assert.match(body.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
            assert.equal(body.name, "Ada Lovelace")
            assert.equal(body.email, "ada@example.com")
        })
    })

    it("POST /users rejeita payload inválido com 400", async () => {
        await withApp(async (app) => {
            const response = await app.inject({
                method: "POST",
                url: "/users",
                payload: {
                    name: "   ",
                    email: "nao-e-email",
                },
            })

            assert.equal(response.statusCode, 400)
            const body = response.json() as {
                statusCode: number
                error: string
                message: string
                details: Array<{ path: string, message: string }>
            }

            assert.equal(body.statusCode, 400)
            assert.equal(body.error, "Bad Request")
            assert.equal(body.message, "Erro de validação")
            assert.ok(body.details.length >= 2)
            assert.ok(body.details.every((detail) => detail.path.length > 0 && detail.message.length > 0))
        })
    })

    it("POST /users retorna 409 quando o e-mail já existe", async () => {
        await withApp(async (app) => {
            const payload = {
                name: "Grace Hopper",
                email: "grace@example.com",
            }

            const created = await app.inject({ method: "POST", url: "/users", payload })
            assert.equal(created.statusCode, 201)

            const duplicate = await app.inject({
                method: "POST",
                url: "/users",
                payload: {
                    name: "Outra Grace",
                    email: "Grace@Example.com",
                },
            })

            assert.equal(duplicate.statusCode, 409)
            assert.deepEqual(duplicate.json(), {
                statusCode: 409,
                error: "Conflict",
                message: "E-mail já cadastrado",
            })
        })
    })

    it("GET /users lista os usuários criados", async () => {
        await withApp(async (app) => {
            const created = await app.inject({
                method: "POST",
                url: "/users",
                payload: {
                    name: "Alan Turing",
                    email: "alan@example.com",
                },
            })
            assert.equal(created.statusCode, 201)

            const response = await app.inject({ method: "GET", url: "/users" })
            assert.equal(response.statusCode, 200)
            assert.deepEqual(response.json(), [created.json()])
        })
    })

    it("GET /docs/json expõe um OpenAPI válido", async () => {
        await withApp(async (app) => {
            const response = await app.inject({ method: "GET", url: "/docs/json" })
            assert.equal(response.statusCode, 200)
            assert.match(String(response.headers["content-type"]), /application\/json/)

            const spec = response.json() as {
                openapi: string
                info: { title: string, version: string }
                paths: Record<string, {
                    get?: { description?: string }
                    post?: { description?: string, responses?: Record<string, unknown> }
                }>
            }

            assert.match(spec.openapi, /^3\.\d+\.\d+$/)
            assert.equal(spec.info.title, "Fastify Swagger Starter")
            assert.equal(spec.info.version, "1.0.0")
            const servers = (spec as { servers?: Array<{ url: string }> }).servers ?? []
            assert.ok(servers.every((server) => server.url.startsWith("/")))
            assert.equal(spec.paths["/health"]?.get?.description, "Verifica se a API está no ar")
            assert.equal(spec.paths["/users"]?.get?.description, "Lista os usuários cadastrados")
            assert.notEqual(spec.paths["/users"]?.get?.description, "Create new user")
            assert.equal(spec.paths["/users"]?.post?.description, "Cria um novo usuário")
            assert.ok(spec.paths["/users"]?.post?.responses?.["201"])
            assert.ok(spec.paths["/users"]?.post?.responses?.["400"])
            assert.ok(spec.paths["/users"]?.post?.responses?.["409"])
        })
    })

    it("GET /docs serve a UI com CSP compatível", async () => {
        await withApp(async (app) => {
            const response = await app.inject({ method: "GET", url: "/docs" })
            assert.equal(response.statusCode, 200)
            assert.match(response.body, /swagger-ui/)

            const csp = String(response.headers["content-security-policy"])
            assert.match(csp, /script-src 'self'/)
            assert.doesNotMatch(csp, /upgrade-insecure-requests/)
        })
    })

    it("erros inesperados respondem 500 sem vazar a mensagem interna", async () => {
        await withApp(async (app) => {
            app.get("/boom", async () => {
                throw new Error("senha-super-secreta")
            })

            const response = await app.inject({ method: "GET", url: "/boom" })
            assert.equal(response.statusCode, 500)
            const body = response.json() as { statusCode: number, error: string, message: string }
            assert.deepEqual(body, {
                statusCode: 500,
                error: "Internal Server Error",
                message: "Erro interno do servidor",
            })
            assert.equal(JSON.stringify(body).includes("senha-super-secreta"), false)
        })
    })
})
