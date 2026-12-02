import type { Firestore } from "firebase-admin/firestore";

// The profile deletion marker is set before this runs. Connector transactions
// check it before creating any new OAuth codes or token index entries.
export async function deleteAssistantReferences(db: Firestore, uid: string): Promise<void> {
  for (const collection of ["assistantLinkCodes", "assistantTokenIndex"]) {
    const query = db.collection(collection).where("uid", "==", uid).limit(300);
    while (true) {
      const page = await query.get();
      if (page.empty) break;
      const batch = db.batch();
      for (const entry of page.docs) batch.delete(entry.ref);
      await batch.commit();
      if (page.size < 300) break;
    }
  }
}
