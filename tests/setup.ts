import { config } from "dotenv";

// Carga .env.test antes de importar cualquier módulo de la app. Vitest no
// propaga `.env` a process.env por sí solo.
config({ path: ".env.test", override: false });
