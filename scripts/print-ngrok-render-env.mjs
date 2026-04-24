const NGROK_API_URL = process.env.NGROK_API_URL || "http://127.0.0.1:4040/api/tunnels";

function resolveRpcTunnel(tunnels) {
  const byTarget = tunnels.find((tunnel) =>
    String(tunnel?.config?.addr || "").includes("8545")
  );
  if (byTarget?.public_url) return byTarget.public_url;

  const httpsTunnel = tunnels.find((tunnel) => tunnel?.proto === "https");
  if (httpsTunnel?.public_url) return httpsTunnel.public_url;

  const tcpTunnel = tunnels.find((tunnel) => tunnel?.proto === "tcp");
  if (tcpTunnel?.public_url) return tcpTunnel.public_url;

  return null;
}

async function main() {
  const response = await fetch(NGROK_API_URL);
  if (!response.ok) {
    throw new Error(`ngrok API request failed: ${response.status}`);
  }
  const body = await response.json();
  const tunnels = Array.isArray(body?.tunnels) ? body.tunnels : [];
  const rpcUrl = resolveRpcTunnel(tunnels);
  if (!rpcUrl) {
    throw new Error("Could not resolve an ngrok public URL from active tunnels.");
  }

  process.stdout.write(`NGROK_PUBLIC_URL=${rpcUrl}\n`);
  process.stdout.write(`RPC_URL=${rpcUrl}\n`);
  process.stdout.write("Copy either value into Render backend environment and restart the service.\n");
}

main().catch((error) => {
  process.stderr.write(`[ngrok-render-env] ${error.message}\n`);
  process.exit(1);
});
