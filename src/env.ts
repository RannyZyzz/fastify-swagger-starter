import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { z } from "zod"

const timeWindowPattern = /^(-?(?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|y)?$/i

function emptyAsUndefined(value: unknown): unknown {
    if (value === undefined || value === null) {
        return undefined
    }

    if (typeof value === "string" && value.trim() === "") {
        return undefined
    }

    return value
}

function isCorsOrigin(value: string): boolean {
    const parts = value.split(",").map((part) => part.trim()).filter((part) => part.length > 0)

    if (parts.length === 0) {
        return false
    }

    if (parts.length === 1 && parts[0] === "*") {
        return true
    }

    return parts.every((part) => {
        if (part === "*") {
            return false
        }

        try {
            const url = new URL(part)
            return (url.protocol === "http:" || url.protocol === "https:") && url.origin === part
        } catch {
            return false
        }
    })
}

const envSchema = z.object({
    NODE_ENV: z.preprocess(
        emptyAsUndefined,
        z.enum(["development", "test", "production"]).default("development"),
    ),
    PORT: z.preprocess(
        emptyAsUndefined,
        z.coerce.number().int().min(1).max(65535).default(3333),
    ),
    HOST: z.preprocess(
        emptyAsUndefined,
        z.string().min(1).default("0.0.0.0"),
    ),
    CORS_ORIGIN: z.preprocess(
        emptyAsUndefined,
        z.string().min(1).refine(isCorsOrigin, {
            message: "Use * ou uma lista de origens http(s) separadas por vírgula",
        }).default("*"),
    ),
    RATE_LIMIT_MAX: z.preprocess(
        emptyAsUndefined,
        z.coerce.number().int().positive().default(100),
    ),
    RATE_LIMIT_TIME_WINDOW: z.preprocess(
        emptyAsUndefined,
        z.string().trim().min(1).refine((value) => timeWindowPattern.test(value), {
            message: "Use milissegundos (ex.: 60000) ou uma duração (ex.: 1 minute)",
        }).default("1 minute"),
    ),
})

export type Env = z.infer<typeof envSchema>

function formatEnvError(error: z.ZodError): string {
    const details = error.issues
        .map((issue) => `- ${issue.path.join(".") || "ambiente"}: ${issue.message}`)
        .join("\n")

    return `Variáveis de ambiente inválidas:\n${details}`
}

function loadDotEnv(filePath = resolve(process.cwd(), ".env")): void {
    if (!existsSync(filePath)) {
        return
    }

    const content = readFileSync(filePath, "utf8")

    for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim()

        if (trimmed.length === 0 || trimmed.startsWith("#")) {
            continue
        }

        const withoutExport = trimmed.startsWith("export ")
            ? trimmed.slice("export ".length).trim()
            : trimmed
        const separator = withoutExport.indexOf("=")

        if (separator <= 0) {
            continue
        }

        const key = withoutExport.slice(0, separator).trim()
        let value = withoutExport.slice(separator + 1).trim()

        if (
            (value.startsWith("\"") && value.endsWith("\""))
            || (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1)
        }

        if (process.env[key] === undefined) {
            process.env[key] = value
        }
    }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
    const parsed = envSchema.safeParse({
        NODE_ENV: source.NODE_ENV,
        PORT: source.PORT,
        HOST: source.HOST,
        CORS_ORIGIN: source.CORS_ORIGIN,
        RATE_LIMIT_MAX: source.RATE_LIMIT_MAX,
        RATE_LIMIT_TIME_WINDOW: source.RATE_LIMIT_TIME_WINDOW,
    })

    if (!parsed.success) {
        throw new Error(formatEnvError(parsed.error))
    }

    return parsed.data
}

let cachedEnv: Env | undefined

export function getEnv(): Env {
    if (cachedEnv) {
        return cachedEnv
    }

    if (process.env.NODE_ENV !== "test") {
        loadDotEnv()
    }

    cachedEnv = loadEnv()
    return cachedEnv
}

export function resolveCorsOrigin(value: string): "*" | string[] {
    if (value.trim() === "*") {
        return "*"
    }

    return value.split(",").map((part) => part.trim()).filter((part) => part.length > 0)
}
