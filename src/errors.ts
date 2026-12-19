import type { FastifyError } from "fastify"
import { hasZodFastifySchemaValidationErrors, isResponseSerializationError } from "fastify-type-provider-zod"
import type { FastifyTypedInstance } from "./types.js"

type ErrorBody = {
    statusCode: number
    error: string
    message: string
    details?: Array<{
        path: string
        message: string
    }>
}

function statusText(statusCode: number): string {
    switch (statusCode) {
        case 400:
            return "Bad Request"
        case 401:
            return "Unauthorized"
        case 403:
            return "Forbidden"
        case 404:
            return "Not Found"
        case 409:
            return "Conflict"
        case 429:
            return "Too Many Requests"
        default:
            return statusCode >= 500 ? "Internal Server Error" : "Error"
    }
}

function validationPath(instancePath: string | undefined): string {
    if (!instancePath) {
        return "(raiz)"
    }

    const normalized = instancePath.replace(/^\//, "").replaceAll("/", ".")
    return normalized.length > 0 ? normalized : "(raiz)"
}

export function registerErrorHandler(app: FastifyTypedInstance): void {
    app.setErrorHandler((error: FastifyError, request, reply) => {
        if (hasZodFastifySchemaValidationErrors(error)) {
            const body: ErrorBody = {
                statusCode: 400,
                error: "Bad Request",
                message: "Erro de validação",
                details: error.validation.map((issue) => ({
                    path: validationPath(issue.instancePath),
                    message: issue.message ?? "Valor inválido",
                })),
            }

            return reply.status(400).send(body)
        }

        if (isResponseSerializationError(error)) {
            request.log.error({ err: error }, "Falha ao serializar a resposta")
            return reply.status(500).send({
                statusCode: 500,
                error: "Internal Server Error",
                message: "Erro interno do servidor",
            } satisfies ErrorBody)
        }

        const statusCode = typeof error.statusCode === "number" && error.statusCode >= 400
            ? error.statusCode
            : 500

        if (statusCode >= 500) {
            request.log.error({ err: error }, "Erro inesperado")
            return reply.status(500).send({
                statusCode: 500,
                error: "Internal Server Error",
                message: "Erro interno do servidor",
            } satisfies ErrorBody)
        }

        return reply.status(statusCode).send({
            statusCode,
            error: statusText(statusCode),
            message: error.message,
        } satisfies ErrorBody)
    })
}
