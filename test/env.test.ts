import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { loadEnv, resolveCorsOrigin } from "../src/env.js"

describe("env", () => {
    it("aplica os valores padrão", () => {
        const env = loadEnv({})

        assert.equal(env.NODE_ENV, "development")
        assert.equal(env.PORT, 3333)
        assert.equal(env.HOST, "0.0.0.0")
        assert.equal(env.CORS_ORIGIN, "*")
        assert.equal(env.RATE_LIMIT_MAX, 100)
        assert.equal(env.RATE_LIMIT_TIME_WINDOW, "1 minute")
    })

    it("converte variáveis numéricas e aceita origens explícitas", () => {
        const env = loadEnv({
            NODE_ENV: "production",
            PORT: "8080",
            HOST: "127.0.0.1",
            CORS_ORIGIN: "http://localhost:5173, https://app.exemplo.com",
            RATE_LIMIT_MAX: "20",
            RATE_LIMIT_TIME_WINDOW: "10 seconds",
        })

        assert.equal(env.PORT, 8080)
        assert.equal(env.RATE_LIMIT_MAX, 20)
        assert.deepEqual(resolveCorsOrigin(env.CORS_ORIGIN), [
            "http://localhost:5173",
            "https://app.exemplo.com",
        ])
    })

    it("rejeita porta e origem inválidas", () => {
        assert.throws(() => loadEnv({ PORT: "0" }), /PORT/)
        assert.throws(() => loadEnv({ CORS_ORIGIN: "localhost:5173" }), /CORS_ORIGIN/)
        assert.throws(() => loadEnv({ NODE_ENV: "staging" }), /NODE_ENV/)
    })

    it("trata * como qualquer origem", () => {
        assert.equal(resolveCorsOrigin("*"), "*")
    })
})
