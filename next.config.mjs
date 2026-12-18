// In this constrained local environment, the TypeScript CLI's captured output
// is unreliable. Next's supported compiler-API path preserves build-time type
// checking without suppressing any TypeScript errors.
export default { experimental: { cpus: 2, useTypeScriptCli: false } }
