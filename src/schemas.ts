import { z } from "zod"

export const userSchema = z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.email(),
})

export const createUserBodySchema = z.object({
    name: z.string().trim().min(1),
    email: z.email(),
})

export const validationErrorSchema = z.object({
    statusCode: z.literal(400),
    error: z.literal("Bad Request"),
    message: z.string(),
    details: z.array(z.object({
        path: z.string(),
        message: z.string(),
    })),
})

export const conflictErrorSchema = z.object({
    statusCode: z.literal(409),
    error: z.literal("Conflict"),
    message: z.string(),
})

export const healthResponseSchema = z.object({
    status: z.literal("ok"),
    uptime: z.number().nonnegative(),
})

export const rootResponseSchema = z.object({
    name: z.string(),
    status: z.literal("ok"),
    docs: z.string(),
})

export type User = z.infer<typeof userSchema>
