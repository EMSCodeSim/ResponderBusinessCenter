import { neon } from '@neondatabase/serverless';
export function db() { return process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null; }
