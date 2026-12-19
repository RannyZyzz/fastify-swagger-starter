import cors from "@fastify/cors"
import helmet from "@fastify/helmet"
import rateLimit from "@fastify/rate-limit"
import swagger from "@fastify/swagger"
import swaggerUi from "@fastify/swagger-ui"
import Fastify, { type FastifyInstance } from "fastify"
import { jsonSchemaTransform, serializerCompiler, validatorCompiler, type ZodTypeProvider } from "fastify-type-provider-zod"
import { registerErrorHandler } from "./errors.js"
import { getEnv, resolveCorsOrigin } from "./env.js"
import { routes } from "./routes.js"

export type BuildAppOptions = {
    logger?: boolean
}

// A UI em /docs é HTML com scripts e estilos do próprio servidor.
// O CSP abaixo vale só para essas rotas e não liga upgrade-insecure-requests,
// para o Swagger continuar abrindo em http://localhost.
const docsContentSecurityPolicy = [
    "default-src 'self'",
    "base-uri 'self'",
    "font-src 'self' https: data:",
    "frame-ancestors 'self'",
    "img-src 'self' data: validator.swagger.io",
    "object-src 'none'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src 'self' https: 'unsafe-inline'",
].join("; ")

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
    const env = getEnv()
    const app = Fastify({
        logger: options.logger ?? env.NODE_ENV !== "test",
    }).withTypeProvider<ZodTypeProvider>()

    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    registerErrorHandler(app)

    await app.register(helmet, {
        global: true,
        crossOriginEmbedderPolicy: false,
        // O processo fala HTTP. HSTS faria o navegador trocar localhost para HTTPS
        // e a UI em /docs deixaria de abrir. Quem terminar TLS no proxy define HSTS lá.
        strictTransportSecurity: false,
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                baseUri: ["'self'"],
                fontSrc: ["'self'", "https:", "data:"],
                formAction: ["'self'"],
                frameAncestors: ["'self'"],
                imgSrc: ["'self'", "data:", "validator.swagger.io"],
                objectSrc: ["'none'"],
                scriptSrc: ["'self'"],
                scriptSrcAttr: ["'none'"],
                styleSrc: ["'self'", "https:"],
                upgradeInsecureRequests: null,
            },
        },
    })

    await app.register(cors, {
        origin: resolveCorsOrigin(env.CORS_ORIGIN),
    })

    await app.register(rateLimit, {
        global: true,
        max: env.RATE_LIMIT_MAX,
        timeWindow: env.RATE_LIMIT_TIME_WINDOW,
        allowList: (request) => {
            const url = request.url.split("?")[0] ?? request.url
            return url === "/health" || url === "/docs" || url.startsWith("/docs/")
        },
        errorResponseBuilder: (_request, context) => {
            const error = new Error(`Limite de requisições excedido. Tente novamente em ${context.after}.`) as Error & { statusCode: number }
            error.statusCode = context.statusCode
            return error
        },
    })

    await app.register(swagger, {
        openapi: {
            info: {
                title: "Fastify Swagger Starter",
                description: "API de exemplo com Fastify, TypeScript, Zod e OpenAPI.",
                version: "1.0.0",
            },
            tags: [
                { name: "system", description: "Informações do serviço" },
                { name: "health", description: "Disponibilidade da API" },
                { name: "users", description: "Usuários em memória" },
            ],
        },
        transform: jsonSchemaTransform,
    })

    await app.register(swaggerUi, {
        routePrefix: "/docs",
        staticCSP: docsContentSecurityPolicy,
        uiConfig: {
            docExpansion: "list",
            deepLinking: true,
        },
    })

    await app.register(routes)

    return app
}
