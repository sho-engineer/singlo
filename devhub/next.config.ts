import { withDurableHarnessAgent } from "@ai-sdk/harness/next";

export default withDurableHarnessAgent(
  {
    poweredByHeader: false,
    reactStrictMode: true,
    turbopack: { root: import.meta.dirname },
    serverExternalPackages: ["@workflow/world-local", "@vercel/sandbox"],
  },
  { agents: ["lib/agents/registry.ts"] },
);
