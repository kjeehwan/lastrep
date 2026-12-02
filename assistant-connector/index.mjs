import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { createHandler } from "./http.mjs";
import { createStore } from "./store.mjs";

const origins = new Map([
  ["lastrep-assistant-staging", "https://lastrep-assistant-staging.web.app"],
  ["lastrep-ebac5", "https://lastrep-assistant-pilot.web.app"],
]);
const firebaseApiKey = defineString("ASSISTANT_FIREBASE_API_KEY");
const flowSecret = defineSecret("ASSISTANT_OAUTH_FLOW_SECRET");
let handler;

export const assistantConnector = onRequest({
  region: "asia-northeast3", invoker: "public", maxInstances: 2, timeoutSeconds: 30, secrets: [flowSecret],
}, (req, res) => {
  const config = JSON.parse(process.env.FIREBASE_CONFIG || "{}");
  const projectId = config.projectId ?? process.env.GCLOUD_PROJECT;
  const origin = origins.get(projectId);
  if (!origin) {
    res.status(503).end();
    return;
  }
  if (!handler) {
    const pilot = projectId === "lastrep-ebac5";
    const app = initializeApp({ projectId });
    handler = createHandler({ origin, firebaseApiKey: firebaseApiKey.value(), flowSecret: flowSecret.value().trim(), auth: getAuth(app),
      store: createStore(getFirestore(app), { requirePilotOpen: pilot }), pilot });
  }
  return handler(req, res);
});
