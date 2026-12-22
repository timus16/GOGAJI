declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
  export class DurableObject<Env = unknown> {
    protected ctx: unknown;
    protected env: Env;
    constructor(state: unknown, env: Env);
  }
}
