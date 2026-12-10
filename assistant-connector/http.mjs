import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { consentAssets, consentPage, consentScript, consentStyles } from "./consent.mjs";
import { consentSessionSeconds, createFlows } from "./flows.mjs";
import { createRoutineServer, routineIdSchema, scope } from "./routines.mjs";
import { grantSeconds, hash, InactiveGrant, InvalidFlow, secretPattern } from "./store.mjs";

export const assistantClients = {
  chatgpt: {
    name: "ChatGPT",
    id: "https://chatgpt.com/oauth/client.json",
    redirect: "https://chatgpt.com/connector_platform_oauth_redirect",
  },
  claude: {
    name: "Claude",
    id: "https://claude.ai/oauth/mcp-oauth-client-metadata",
    redirect: "https://claude.ai/api/mcp/auth_callback",
  },
};
const verifierPattern = /^[a-zA-Z0-9._~-]{43,128}$/;
const bearer = req => req.headers.authorization?.match(/^Bearer ([a-zA-Z0-9_.-]+)$/i)?.[1];
const cookie = req => req.headers.cookie?.split(/;\s*/).find(pair => pair.startsWith("__session="))?.slice(10);
const sessionCookie = "__session=";
const csrfCookieOptions = `Path=/; Max-Age=${consentSessionSeconds}; HttpOnly; SameSite=Strict`;

async function readBody(req, contentType, limit) {
  if (req.headers["content-type"]?.split(";", 1)[0] !== contentType) throw new InvalidFlow();
  if (req.rawBody) {
    if (req.rawBody.length > limit) throw new InvalidFlow();
    return req.rawBody;
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) throw new InvalidFlow();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function uniqueParams(params) {
  if (new Set(params.keys()).size !== [...params.keys()].length) throw new InvalidFlow();
  return Object.fromEntries(params);
}

async function streamMcp(req, res, resource, access) {
  const body = await readBody(req, "application/json", 128 * 1024);
  const headers = new Headers(req.headers);
  headers.delete("authorization");
  const request = new Request(resource, { headers, method: "POST", body });
  const server = createRoutineServer(access);
  try {
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } finally {
    await server.close();
  }
}

export function createHandler({ origin, firebaseApiKey, flowSecret, store, auth, pilot = false }) {
  const providers = pilot ? [assistantClients.claude] : Object.values(assistantClients);
  const clients = new Map(providers.map(client => [client.id, client]));
  const flows = createFlows(flowSecret);
  const secure = origin.startsWith("https:");
  const resource = origin + "/mcp";
  const discovery = origin + "/.well-known/oauth-protected-resource/mcp";
  const issueCookie = `${csrfCookieOptions}${secure ? "; Secure" : ""}`;
  const authUid = async (req, browser = true) => {
    const identity = bearer(req);
    if (!identity) throw new InactiveGrant();
    try {
      const token = await auth.verifyIdToken(identity, true);
      const provider = token.firebase.sign_in_provider;
      if (provider !== "password" && (browser || !pilot || provider !== "google.com")) throw new InactiveGrant();
      return token.uid;
    } catch {
      throw new InactiveGrant();
    }
  };

  return async function handle(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const json = (status, value) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
    const error = (status, name) => json(status, { error: name });
    const authenticate = () => {
      res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${discovery}", scope="${scope}"`);
      return error(401, "invalid_token");
    };
    try {
      if (req.headers.origin && req.headers.origin !== origin) return error(403, "forbidden");
      const { pathname, searchParams } = new URL(req.url, origin);
      if (req.method === "GET") {
        if (pathname === "/.well-known/oauth-protected-resource/mcp") {
          return json(200, { resource, authorization_servers: [origin], scopes_supported: [scope], bearer_methods_supported: ["header"] });
        }
        if (pathname === "/.well-known/oauth-authorization-server") {
          return json(200, {
            issuer: origin, authorization_endpoint: origin + "/authorize", token_endpoint: origin + "/token",
            revocation_endpoint: origin + "/revoke", scopes_supported: [scope],
            response_types_supported: ["code"], grant_types_supported: ["authorization_code"],
            token_endpoint_auth_methods_supported: ["none"], revocation_endpoint_auth_methods_supported: ["none"],
            code_challenge_methods_supported: ["S256"], authorization_response_iss_parameter_supported: true,
            client_id_metadata_document_supported: true,
          });
        }
        if (pathname === "/authorize") {
          const query = uniqueParams(searchParams);
          const client = clients.get(query.client_id);
          if (!client || query.redirect_uri !== client.redirect ||
              query.resource !== resource || (query.scope && query.scope !== scope) || query.response_type !== "code" ||
              query.code_challenge_method !== "S256" || !secretPattern.test(query.code_challenge ?? "") ||
              !query.state || query.state.length > 1024) return error(400, "invalid_request");
          const { id, browser } = flows.start({
            clientId: client.id, redirect: client.redirect, resource, state: query.state, challenge: query.code_challenge,
          });
          res.setHeader("Set-Cookie", `${sessionCookie}${browser}; ${issueCookie}`);
          return res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
          }).end(consentPage(id, firebaseApiKey, client.name, pilot));
        }
        if (pathname === "/consent.js") {
          return res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" }).end(consentScript);
        }
        if (pathname === "/consent.css") {
          return res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" }).end(consentStyles);
        }
        const asset = consentAssets.get(pathname);
        if (asset) return res.writeHead(200, { "Content-Type": asset.type, "Cache-Control": "public, max-age=86400" }).end(asset.body);
        if (pathname === "/link/routines") return json(200, { routines: await store.listRoutines(await authUid(req)) });
        if (pathname === "/link/status") return json(200, await store.connectionStatus(await authUid(req, false)));
      }
      if (req.method === "POST") {
        if (pathname === "/link/approve" || pathname === "/link/cancel") {
          if (req.headers.origin !== origin) return error(403, "forbidden");
          const body = JSON.parse(await readBody(req, "application/json", 4096));
          const flow = flows.finish(body.flow, cookie(req));
          const client = clients.get(flow.query.clientId);
          if (client?.redirect !== flow.query.redirect) throw new InvalidFlow();
          const selection = pathname === "/link/approve"
            ? { uid: await authUid(req), routineId: routineIdSchema.nullable().parse(body.routineId) }
            : undefined;
          const redirect = new URL(client.redirect);
          redirect.searchParams.set("state", flow.query.state);
          redirect.searchParams.set("iss", origin);
          if (selection) {
            await store.approve({ ...flow, selection });
            redirect.searchParams.set("code", flow.authorizationCode);
          } else redirect.searchParams.set("error", "access_denied");
          res.setHeader("Set-Cookie", `${sessionCookie}; ${issueCookie}; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0`);
          return json(200, { redirect: redirect.href });
        }
        if (pathname === "/link/enable") {
          const uid = await authUid(req, false);
          const body = JSON.parse(await readBody(req, "application/json", 1024));
          return json(200, await store.enableLinking(uid, body.version));
        }
        if (pathname === "/link/disconnect") {
          const uid = await authUid(req, false);
          await store.disconnect(uid);
          return json(200, await store.connectionStatus(uid));
        }
        if (pathname === "/token" || pathname === "/revoke") {
          const form = uniqueParams(new URLSearchParams((await readBody(req, "application/x-www-form-urlencoded", 8192)).toString()));
          if (pathname === "/revoke") {
            if (form.client_id && !clients.has(form.client_id)) return error(400, "invalid_client");
            if (secretPattern.test(form.token ?? "")) await store.revoke(form.token, form.client_id);
            return res.writeHead(200).end();
          }
          const client = clients.get(form.client_id);
          if (!client) return error(400, "invalid_client");
          if (form.grant_type !== "authorization_code") return error(400, "unsupported_grant_type");
          if (form.redirect_uri !== client.redirect || !secretPattern.test(form.code ?? "") ||
              !verifierPattern.test(form.code_verifier ?? "")) return error(400, "invalid_grant");
          let accessToken;
          try {
            accessToken = await store.exchange({ authorizationCode: form.code, challenge: hash(form.code_verifier),
              clientId: form.client_id, redirect: form.redirect_uri, resource: form.resource });
          } catch (cause) {
            if (cause instanceof InvalidFlow) return error(400, "invalid_grant");
            throw cause;
          }
          return json(200, { access_token: accessToken, token_type: "Bearer", expires_in: grantSeconds, scope });
        }
      }
      if (pathname !== "/mcp") return error(404, "not_found");
      const token = bearer(req);
      if (!secretPattern.test(token ?? "")) return authenticate();
      const { uid, access } = await store.findGrant(token);
      if (req.method !== "POST") return res.writeHead(405, { Allow: "POST" }).end();
      try {
        if ((await auth.getUser(uid)).disabled) return authenticate();
      } catch {
        return authenticate();
      }
      await streamMcp(req, res, resource, access);
    } catch (cause) {
      if (res.headersSent) res.destroy();
      else if (cause instanceof InactiveGrant) authenticate();
      else if (cause instanceof InvalidFlow || cause instanceof SyntaxError || cause.name === "ZodError") error(400, "invalid_request");
      else error(500, "server_error");
    }
  };
}
