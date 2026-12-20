import { z } from 'zod';

// Zod 4 otherwise probes eval support with `new Function('')` on first parse.
// Strict CSP reports that caught probe as a `securitypolicyviolation` and
// console error, so enable Zod's CSP-safe jitless mode before any schema runs.
z.config({ jitless: true });
