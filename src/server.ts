import { buildApp } from "./app.js"
import { getEnv } from "./env.js"

async function start(): Promise<void> {
    let app: Awaited<ReturnType<typeof buildApp>> | undefined
    let shuttingDown = false

    const shutdown = async (signal: NodeJS.Signals) => {
        if (shuttingDown) {
            return
        }

        shuttingDown = true

        if (!app) {
            process.exit(0)
        }

        app.log.info({ signal }, "Encerrando o servidor")

        try {
            await app.close()
            process.exit(0)
        } catch (error) {
            app.log.error(error)
            process.exit(1)
        }
    }

    process.on("SIGINT", () => {
        void shutdown("SIGINT")
    })
    process.on("SIGTERM", () => {
        void shutdown("SIGTERM")
    })

    try {
        const env = getEnv()
        app = await buildApp()
        await app.listen({ port: env.PORT, host: env.HOST })
        app.log.info(`Documentação disponível em http://localhost:${env.PORT}/docs`)
    } catch (error) {
        if (app) {
            app.log.error(error)
        } else {
            console.error(error instanceof Error ? error.message : error)
        }

        process.exit(1)
    }
}

void start()
