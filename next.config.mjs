// In this constrained local environment, the TypeScript CLI's captured output
// is unreliable. Next's supported compiler-API path preserves build-time type
// checking without suppressing any TypeScript errors.
export default {
  allowedDevOrigins: ['127.0.0.1'],
  // A separate test build directory lets an explicitly ported E2E server run
  // alongside an existing local development server without sharing its lock.
  distDir: process.env.PLAYWRIGHT_TEST_PORT ? '.next-e2e' : '.next',
  experimental: { cpus: 2, useTypeScriptCli: false },
}
