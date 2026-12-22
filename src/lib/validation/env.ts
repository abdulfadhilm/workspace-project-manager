import { z } from "zod";

const environmentSchema = z.object({
  DATABASE_URL: z.string().url(),
});

export const env = environmentSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
});
