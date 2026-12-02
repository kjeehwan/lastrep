const target = process.argv[2];
const project = process.env.GCLOUD_PROJECT;

if (target === "staging" && project === "lastrep-assistant-staging") process.exit(0);
if (target === "pilot" && project === "lastrep-ebac5" && process.env.LASTREP_ASSISTANT_PILOT_DEPLOY === "1") {
  process.exit(0);
}

throw new Error("Use the matching assistant Firebase project. Pilot deployment also requires LASTREP_ASSISTANT_PILOT_DEPLOY=1.");
