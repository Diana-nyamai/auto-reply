import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  logging: { incomingRequests: { ignore: [/^\/api\/webhooks\/instagram/, /^\/api\/instagram\/connect\/callback/] } },
};

export default config;
