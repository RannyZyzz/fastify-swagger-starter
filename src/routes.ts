import { randomUUID } from "node:crypto"
import { conflictErrorSchema, createUserBodySchema, healthResponseSchema, rootResponseSchema, userSchema, validationErrorSchema, type User } from "./schemas.js"
import type { FastifyTypedInstance } from "./types.js"

export async function routes(app: FastifyTypedInstance): Promise<void> {
    const users: User[] = []

    app.get("/", {
        schema: {
            tags: ["system"],
            description: "Informações básicas do serviço",
            response: {
                200: rootResponseSchema,
            },
        },
    }, async () => {
        return {
            name: "fastify-swagger-starter",
            status: "ok" as const,
            docs: "/docs",
        }
    })

    app.get("/health", {
        schema: {
            tags: ["health"],
            description: "Verifica se a API está no ar",
            response: {
                200: healthResponseSchema,
            },
        },
    }, async () => {
        return {
            status: "ok" as const,
            uptime: process.uptime(),
        }
    })

    app.get("/users", {
        schema: {
            tags: ["users"],
            description: "Lista os usuários cadastrados",
            response: {
                200: userSchema.array(),
            },
        },
    }, async () => {
        return users
    })

    app.post("/users", {
        schema: {
            tags: ["users"],
            description: "Cria um novo usuário",
            body: createUserBodySchema,
            response: {
                201: userSchema,
                400: validationErrorSchema,
                409: conflictErrorSchema,
            },
        },
    }, async (request, reply) => {
        const { name, email } = request.body
        const normalizedEmail = email.toLowerCase()
        const duplicate = users.some((user) => user.email.toLowerCase() === normalizedEmail)

        if (duplicate) {
            return reply.status(409).send({
                statusCode: 409 as const,
                error: "Conflict" as const,
                message: "E-mail já cadastrado",
            })
        }

        const user: User = {
            id: randomUUID(),
            name,
            email,
        }

        users.push(user)

        return reply.status(201).send(user)
    })
}
