import { changeRecipients, emptySharingState, failedSharingList, receiptLabel, receiptSummary, retryableLinkError, unavailableLinkError, sharingRowLabel, sharingSendNotice, type SharingList, type SharingItem as Item } from "./sharingInbox";
import { displayIdentity } from "./displayIdentity";
import { usernameAction, type UsernameReview } from "./usernameReview";
import { AppGuideTip } from "../onboarding/live/AppGuide";
import { SharingPlanPreview } from "./SharingPlanPreview";
import type { SharingPreviewUnits } from "./sharingSetTable";
import { SharingProgramPreview } from "./SharingProgramPreview";
import { isSharedProgram, type SharedPlan } from "./sharingContract";
import { NotebookInfoButton } from "../ui/notebook/NotebookInfoButton";
import { showAppAlert } from "../ui/appDialog";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  documentId,
  query as firestoreQuery,
  limit,
  onSnapshot,
  orderBy,
  where,
} from "firebase/firestore";
import { ChevronLeft, Ban, Check, CheckCheck, CheckCircle2, ChevronRight, CircleAlert, Clock3, Copy, Mail, MessageCircle, MoreHorizontal, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Share, Switch, Text, View, useWindowDimensions } from "react-native";
import { db } from "../config/firebaseConfig";
import { useNotebook, useNotebookStyles, useOverlayPalette } from "../ui/notebook/Notebook";
import { NotebookTextInput } from "../ui/notebook/NotebookTextInput";

import { WorkoutModalShell } from "../workouts/workoutLog/WorkoutModalShell";
import { createStyles } from "../workouts/workoutLog/workoutLogStyles";
import { SharingPlanEditor } from "./SharingPlanEditor";
import { sharingDraftMessage, sharingEmailDraftUrl } from "./sharingLinkDraft";
import { queueSavedRoutine, queueSharedWorkout } from "./sharingBridge";
import {
  SHARING_LIMITS,
  normalizeSharingUsername,
  validSharingUsername,
} from "./sharingContract";
import { omitSharingWeights } from "./sharingPlan";
import {
  sendWorkoutInLastrep,
  sharingCall as invokeSharing,
  sharingError,
  type SharingDelivery,
  type SharingPerson,
  type SharingSent,
  type SharingSnapshot,
} from "./sharingService";
type Props = {
  uid: string | null;
  screen: "center" | "send" | "username" | "link";
  initialPlan: SharedPlan | null;
  token: string;
  username: string;
  usernameSuggestion?: string;
  enabled: boolean;
  settingsReady: boolean;
  unreadCount: number;
  requestCount: number;
  onSignInRequested: () => void;
  onLinkUnavailable?: () => void;
  onClose: () => void;
  onUsernameSaved: (username: string) => void;
};
type Step =
  | "center"
  | "sender-options"
  | "preview"
  | "edit"
  | "people"
  | "result"
  | "external"
  | "program-routine"
  | "program-saved";
type Outcome = SharingPerson & {
  status: string;
};
const EMPTY_SHARING_ITEMS: Item[] = [];
export function SharingDialogs({
  uid,
  screen,
  initialPlan,
  token,
  username,
  usernameSuggestion = "",
  enabled,
  settingsReady,
  unreadCount,
  requestCount,
  onSignInRequested,
  onLinkUnavailable,
  onClose,
  onUsernameSaved,
}: Props) {
  const sharingCall = useCallback(
    function scopedSharingCall<T>(
      op: string,
      data: Record<string, unknown> = {},
    ) {
      return invokeSharing<T>(op, { ...data, expectedUid: uid });
    },
    [uid],
  );
  const overlayPalette = useOverlayPalette();
  const { colors } = useNotebook(),
    styles = useNotebookStyles(createStyles),
    router = useRouter();
  const { height: windowHeight, width: windowWidth, fontScale } = useWindowDimensions();
  const centerHeight = Math.min(480, windowHeight * 0.82);
  const inlineRequestActions = windowWidth >= 360 && fontScale < 1.5;
  const [step, setStep] = useState<Step>(
      screen === "center" ? "center" : "preview",
    ),
    [tab, setTab] = useState<"Inbox" | "Requests" | "Sent">("Inbox");
  const [review, setReview] = useState<UsernameReview | null>(null);
  const [name, setName] = useState(() => {
    const suggested = normalizeSharingUsername(usernameSuggestion).replace(/\s+/g, "_").replace(/[^a-z0-9._]/g, "").slice(0, 24);
    return username || (validSharingUsername(suggested) ? suggested : "");
  }),
    [plan, setPlan] = useState(initialPlan),
    [snapshot, setSnapshot] = useState<SharingSnapshot | null>(null),
    [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const action = usernameAction(!!colors.pilot, username, normalizeSharingUsername(name), review);
  const reviewChange = action !== "save";
  const reviewing = action === "confirm";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState("");
  const [previewPreferences, setPreviewPreferences] = useState<({ uid: string } & SharingPreviewUnits) | null>(null);
  const previewUnits = previewPreferences?.uid === uid ? previewPreferences : undefined;
  useEffect(() => {
    if (!uid) return;
    let active = true;
    const unsubscribe = onSnapshot(doc(db, "users", uid), snapshot => {
      if (!active) return;
      const data = snapshot.data();
      setPreviewPreferences({ uid, weightUnit: data?.weightUnit === "lbs" ? "lbs" : "kg", distanceUnit: data?.distanceUnit === "mi" ? "mi" : "km" });
    }, () => { if (active) setPreviewPreferences(null); });
    return () => { active = false; unsubscribe(); };
  }, [uid]);
  const [programRoutineKey, setProgramRoutineKey] = useState<string | null>(null);
  type SavedProgram = { id: string; routineCount: number; hasRun?: boolean; created: boolean };
  const [savedProgram, setSavedProgram] = useState<SavedProgram | null>(null);
  const [blockTarget, setBlockTarget] = useState<SharingDelivery | null>(null);
  const [accepted, setAccepted] = useState<SharingDelivery | null>(null);
  const [canRetryLink, setCanRetryLink] = useState(false);
  const [pageSize, setPageSize] = useState(40);
  const [retentionTick, setRetentionTick] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  const [listCache, setListCache] = useState<Record<string, SharingList>>({});
  const listSlot = `${uid}:${tab}`;
  const listKey = `${listSlot}:${pageSize}:${retentionTick}`;
  const listState = listCache[listSlot]?.key === listKey ? listCache[listSlot] : undefined;
  const items = listState?.items ?? EMPTY_SHARING_ITEMS;
  const sharingEnabled = settingsReady ? enabled : undefined;
  const emptyState = emptySharingState(listState, tab, sharingEnabled);
  const sendNotice = sharingSendNotice(sharingEnabled, username);
  const [includeWeights, setIncludeWeights] = useState(true),
    [query, setQuery] = useState(""),
    [searchResult, setSearchResult] = useState<{
      query: string;
      people: SharingPerson[];
    }>({ query: "", people: [] }),
    [selected, setSelected] = useState<SharingPerson[]>([]),
    [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [link, setLink] = useState<{
    url: string;
    snapshotId: string;
    includeWeights: boolean;
  } | null>(null);
  const mounted = useRef(true),
    locked = useRef(false);
  const people = searchResult.query === query ? searchResult.people : [];
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const run = async (action: () => Promise<void>, operation?: "block") => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setFeedback("");
    setAccepted(null);
    try {
      await action();
    } catch (e) {
      if (!mounted.current) return;
      if (screen === "link" && unavailableLinkError(e)) {
        // A direct link has a landing page. After sign-in the preview is over Home.
        if (onLinkUnavailable) {
          onLinkUnavailable();
          onClose();
          return;
        }
        setPlan(null);
        setSnapshot(null);
        setStep("preview");
      }
      setError(sharingError(e, screen === "username" ? "username" : operation));
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  useEffect(() => {
    if (!uid || step !== "center") return;
    let active = true;
    void sharingCall("cleanup").catch(() => undefined);
    const source = collection(
      db,
      "users",
      uid,
      tab === "Sent" ? "sharingSent" : "sharingInbox",
    );
    const list = firestoreQuery(
      source,
      ...(tab === "Sent"
        ? []
        : [where("status", "==", tab === "Requests" ? "request" : "inbox")]),
      where(
        "createdAtMs",
        ">",
        Date.now() - SHARING_LIMITS.historyDays * 86400_000,
      ),
      orderBy("createdAtMs", "desc"),
      orderBy(documentId(), "desc"),
      limit(pageSize),
    );
    const stop = onSnapshot(
      list,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!active) return;
        const nextItems = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as Item);
        setListCache(cache => ({
          ...cache,
          [listSlot]: { key: listKey, items: nextItems, hasMore: !snapshot.metadata.fromCache && snapshot.size === pageSize, state: snapshot.metadata.fromCache ? "cached" : "ready" },
        }));
      },
      () => {
        if (!active) return;
        setListCache(cache => ({ ...cache, [listSlot]: failedSharingList(cache[listSlot], listKey) }));
      },
    );
    return () => {
      active = false;
      stop();
    };
  }, [uid, step, tab, pageSize, listSlot, listKey, sharingCall, retryTick]);
  const loadLink = () => void run(async () => {
    setCanRetryLink(false);
    try {
      const result = await sharingCall<SharingSnapshot>("snapshot", { token });
      if (mounted.current) {
        setSnapshot(result);
        setPlan(result.plan);
      }
    } catch (e) {
      if (mounted.current) setCanRetryLink(retryableLinkError(e));
      throw e;
    }
  });
  useEffect(() => {
    if (screen === "link") loadLink();
    // The provider remounts this dialog for each link and account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (step !== "people" || query.trim().replace(/^@/, "").length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void sharingCall<{ people: SharingPerson[] }>("search", { query })
        .then((result) => {
          if (!cancelled) setSearchResult({ query, people: result.people });
        })
        .catch((e) => {
          if (!cancelled) setError(sharingError(e));
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, step, sharingCall]);
  const close = () => {
    if (locked.current) return;
    if (blockTarget) {
      setBlockTarget(null);
      if (step === "sender-options") setStep("preview");
      setError("");
      return;
    }
    if (["edit", "sender-options", "people", "external", "program-routine"].includes(step)) {
      setError("");
      setFeedback("");
      setStep("preview");
      return;
    }
    if (screen === "center" && step === "preview") return backToSharing();
    onClose();
  };
  useEffect(() => {
    if (step !== "center" || !items.length) return;
    const nextExpiry = Math.min(
      ...items.map(
        (item) => item.createdAtMs + SHARING_LIMITS.historyDays * 86400_000,
      ),
    );
    const timer = setTimeout(
      () => setRetentionTick((value) => value + 1),
      Math.max(50, Math.min(nextExpiry - Date.now() + 50, 2147483647)),
    );
    return () => clearTimeout(timer);
  }, [items, step]);
  const openItem = (item: Item) =>
    void run(async () => {
      const result = await sharingCall<SharingSnapshot>(
        "snapshot",
        "sender" in item ? { deliveryId: item.id } : { sentId: item.id },
      );
      if (!mounted.current) return;
      setSnapshot(result);
      setPlan(result.plan);
      setSelectedItem(item);
      setIncludeWeights(true);
      setStep("preview");
      if ("sender" in item) {
        await sharingCall("respond", { deliveryId: item.id, action: "read" });
        setListCache(cache => {
          const slot = `${uid}:Inbox`;
          const inbox = cache[slot];
          if (!inbox) return cache;
          return { ...cache, [slot]: { ...inbox, items: inbox.items.map(row =>
            row.id === item.id ? { ...row, unread: false } : row) } };
        });
      }
    });
  const respond = (item: SharingDelivery, action: "accept" | "decline" | "block") =>
    void run(async () => {
      await sharingCall("respond", { deliveryId: item.id, action });
      if (!mounted.current) return;
      setBlockTarget(null);
      if (action === "accept") setAccepted({ ...item, status: "inbox", unread: true });
      if (action === "block" && (step === "preview" || step === "sender-options")) {
        setSelectedItem(null);
        setPlan(null);
        setSnapshot(null);
        setStep("center");
      }
      setFeedback(
        action === "accept"
          ? "Request accepted. Added to Inbox."
          : action === "block"
            ? "Sender blocked."
            : "Request declined.",
      );
    }, action === "block" ? "block" : undefined);
  const outgoing = plan
    ? includeWeights
      ? plan
      : omitSharingWeights(plan)
    : null;
  const send = () =>
    void run(async () => {
      if (!outgoing || !uid || !sharingEnabled) return;
      const result = await sendWorkoutInLastrep(
        uid,
        outgoing,
        selected.map((p) => p.uid),
      );
      if (mounted.current) {
        setOutcomes(result.recipients);
        setStep("result");
      }
    });
  const createLink = () =>
    void run(async () => {
      if (!outgoing) return;
      const result = await sharingCall<{
        token: string;
        snapshotId: string;
      }>("link", { plan: outgoing });
      const base = process.env.EXPO_PUBLIC_WORKOUT_SHARING_URL;
      const url =
        base && /^https:\/\//.test(base)
          ? `${base.replace(/\/$/, "")}/w/${result.token}`
          : Linking.createURL(`w/${result.token}`);
      if (mounted.current) {
        setLink({ url, snapshotId: result.snapshotId, includeWeights });
        setStep("external");
      }
    });
  const externalDraft = (kind: "messages" | "email" | "chooser" | "copy") =>
    void run(async () => {
      if (!link) return;
      const planKind = plan && isSharedProgram(plan) ? "program" : "workout";
      const message = sharingDraftMessage(plan?.title || "Workout", link.url, planKind);
      if (kind === "copy") {
        await Clipboard.setStringAsync(link.url);
        setFeedback("Link copied.");
      } else if (kind === "chooser") await Share.share({ message });
      else
        await Linking.openURL(
          kind === "messages"
            ? `sms:?body=${encodeURIComponent(message)}`
            : sharingEmailDraftUrl(plan?.title || "Workout", link.url, planKind),
        );
    });
  const openSavedProgram = (start = false) => {
    if (!savedProgram) return;
    onClose();
    router.navigate({pathname:"/workout/log",params:{sharedProgramId:savedProgram.id,programAction:start?"start":"library"}});
  };
  const saveSharedProgram = () => void run(async () => {
    const result = await sharingCall<SavedProgram>("importProgram",screen === "link" ? {token} : selectedItem && "sender" in selectedItem ? {deliveryId:selectedItem.id} : {sentId:selectedItem?.id});
    if(mounted.current){setSavedProgram(result);setStep("program-saved");}
  });
  const useWorkout = () => {
    if (!uid || !plan || isSharedProgram(plan)) {
      setError("Sign in to use this workout.");
      return;
    }
    queueSharedWorkout(uid, plan);
    onClose();
    router.navigate({
      pathname: "/workout/log",
      params: { sharedIntent: String(Date.now()) },
    });
  };
  const saveRoutine = () =>
    void run(async () => {
      const result = await sharingCall<{
        id: string;
        created: boolean;
      }>(
        "importRoutine",
        screen === "link"
          ? { token }
          : selectedItem && "sender" in selectedItem
            ? { deliveryId: selectedItem.id }
            : { sentId: selectedItem?.id },
      );
      if (!mounted.current || !uid) return;
      const showSharedRoutines = result.created ? String(Date.now()) : queueSavedRoutine(uid, result.id);
      onClose();
      router.navigate({ pathname: "/workout/log", params: { showSharedRoutines } });
    });
  const visible = items.filter((i) =>
    tab === "Sent"
      ? !("sender" in i)
      : "sender" in i &&
        i.status === (tab === "Requests" ? "request" : "inbox"),
  );
  const sentPreview = selectedItem && !("sender" in selectedItem);
  const programPlan = outgoing && isSharedProgram(outgoing) ? outgoing : null;
  const programRoutine = programPlan?.routines.find(r => r.key === programRoutineKey);
  const receivedWorkout = step === "preview" && !!snapshot && !sentPreview && !programPlan;
  const backToSharing = () => {
    setError("");
    setFeedback("");
    setSelectedItem(null);
    setPlan(null);
    setSnapshot(null);
    setStep("center");
  };
  const status = error || feedback || busy ? (
    <View style={{ gap: 14 }}>
      {!!error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>}
      {!!feedback && <Text accessibilityLiveRegion="polite" style={styles.modalText}>{feedback}</Text>}
      {accepted && <SharingButton label="Open plan" busy={busy} onPress={() => openItem(accepted)} />}
      {canRetryLink && <SharingButton label="Retry" busy={busy} onPress={loadLink} />}
      {busy && <Text accessibilityLiveRegion="polite" style={styles.muted}>
        {step === "people" ? `Sending to ${selected.map(p => displayIdentity(p)).join(", ")}…` : "Please wait…"}
      </Text>}
    </View>
  ) : null;
  const planWord = programPlan ? "program" : "workout";
  const title = screen === "link" && !snapshot ? "Shared plan" :
    step === "program-routine" ? programRoutine?.plan.title ?? "Routine" : step === "program-saved" ? (savedProgram?.created ? "Program saved" : "Already saved") :
    screen === "username"
      ? reviewChange ? "Change username" : "Username"
      : step === "center"
        ? "Sharing"
        : step === "edit"
          ? "Edit workout"
          : step === "people"
            ? "Send in Lastrep"
            : step === "result"
                ? outcomes.length === 1 && outcomes[0].status === "request"
                  ? "Sharing request sent"
                  : outcomes.length === 1 && outcomes[0].status === "awaiting-acceptance"
                    ? "Request pending"
                  : outcomes.some((person) => person.status === "inbox" || person.status === "request")
                    ? programPlan ? "Program sent" : "Workout sent"
                    : "Sharing update"
                : step === "external"
                  ? "Share with"
                  : sentPreview
                    ? programPlan ? "Sent program" : "Sent workout"
                    : screen === "center" || screen === "link"
                      ? programPlan ? "Received program" : "Shared workout"
                      : programPlan ? "Review program" : "Review workout";
  if (blockTarget) {
    return (
      <WorkoutModalShell visible onRequestClose={close} dismissOnBackdropPress={!busy}
        backdropStyle={styles.modalBackdrop} cardStyle={{ ...styles.modalCard, maxWidth: 600 }}>
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={[styles.modalTitle, { marginBottom: 0 }]}>Block {displayIdentity(blockTarget.sender)}?</Text>
          <Text style={styles.modalText}>They won’t be able to send you workouts or programs in Lastrep. You can’t undo this in the app.</Text>
          {status}
          <SharingButton label="Cancel" onPress={close} busy={busy} />
          <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
            style={styles.secondaryButton} onPress={() => respond(blockTarget, "block")}>
            <Text style={[styles.secondaryText, { color: colors.danger }]}>Block sender</Text>
          </Pressable>
        </View>
      </WorkoutModalShell>
    );
  }
  if (step === "sender-options" && selectedItem && "sender" in selectedItem) {
    return (
      <WorkoutModalShell visible onRequestClose={close} dismissOnBackdropPress={!busy}
        backdropStyle={styles.modalBackdrop} cardStyle={{ ...styles.modalCard, maxWidth: 600 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text accessibilityRole="header" style={[styles.modalTitle, { flex: 1, marginBottom: 0 }]}>Sender options</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close sender options" disabled={busy} onPress={close}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <X color={colors.ink} size={22} />
          </Pressable>
        </View>
        <View style={{ flexDirection: inlineRequestActions ? "row" : "column", alignItems: inlineRequestActions ? "center" : "stretch", gap: 16, paddingVertical: 16 }}>
          <View style={{ flex: inlineRequestActions ? 1 : undefined, minWidth: 0, gap: 6 }}>
            <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "500" }}>{displayIdentity(selectedItem.sender)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Block sender ${displayIdentity(selectedItem.sender)}`}
            disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => { setError(""); setBlockTarget(selectedItem); }}
            style={{ minWidth: 64, minHeight: 56, paddingVertical: 4, alignItems: "center", justifyContent: "center", gap: 6, opacity: busy ? 0.5 : 1 }}>
            <Ban color={colors.danger} size={22} strokeWidth={1.7} />
            <Text style={{ color: colors.danger, fontSize: 12, textAlign: "center" }}>Block</Text>
          </Pressable>
        </View>
        {!!error && <Text accessibilityRole="alert" style={{ color: colors.danger, marginTop: 12 }}>{error}</Text>}
        {busy && <Text accessibilityLiveRegion="polite" style={styles.muted}>Please wait...</Text>}
      </WorkoutModalShell>
    );
  }
  return (
    <WorkoutModalShell
      visible
      onRequestClose={close}
      dismissOnBackdropPress={!busy}
      backdropStyle={styles.modalBackdrop}
      cardStyle={{ ...styles.modalCard, maxWidth: step === "edit" ? 760 : 600, ...(step === "center" ? { height: centerHeight } : {}) }}
      // The shared card reserves footer space, or scrolls it on short displays.
      footer={step === "center" ? status : undefined}
    >
      {step === "edit" && plan && !isSharedProgram(plan) ? (
        <SharingPlanEditor
          plan={plan}
          onCancel={() => setStep("preview")}
          onReview={(next) => {
            setPlan(next);
            setSelectedItem(null);
            setSnapshot(null);
            setStep("preview");
          }}
        />
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {receivedWorkout && screen === "center" && (
              <Pressable accessibilityRole="button" accessibilityLabel="Back to Sharing" disabled={busy} onPress={backToSharing}
                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                <ChevronLeft color={colors.ink} size={22} strokeWidth={1.5} />
              </Pressable>
            )}
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
            <Text
              accessibilityRole="header"
              style={[styles.modalTitle, { flexShrink: 1, marginBottom: 0 }]}
            >
              {receivedWorkout ? plan?.title : title}
            </Text>
            {(step === "center" || step === "preview" && !!programPlan) && (
              <NotebookInfoButton
                label="About sharing"
                onPress={() =>
                  showAppAlert(
                    "Sharing",
                    `Turn on sharing in Settings to exchange workouts and programs. Accept a request to receive future plans from that person in Inbox. Decline stops new requests from them for 7 days. Block stops future shares from them.\n\nPlans include targets. Personal notes, recorded effort, completed days and recovery stay private.\n\nIn Sent, a clock means waiting for acceptance, one check means delivered, and two checks mean viewed. External links don’t report who viewed them. Sharing again creates a new delivery.\n\nHistory and links expire after ${SHARING_LIMITS.historyDays} days. Saved copies stay in your account.`,
                  )
                }
              />
            )}
            </View>
            {step === "preview" && snapshot && selectedItem && "sender" in selectedItem && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sender options"
                disabled={busy}
                onPress={() => setStep("sender-options")}
                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
              >
                <MoreHorizontal color={colors.ink} size={22} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close sharing"
              disabled={busy}
              onPress={onClose}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <X color={colors.ink} size={22} />
            </Pressable>
          </View>
          <View style={{ gap: 14, marginTop: 16 }}>
          {screen === "username" ? (
            <>
              {reviewing ? <Text style={styles.modalText}>Change @{username} to @{normalizeSharingUsername(name)}? Your previous username will become available to others. This change takes effect immediately.</Text> : <>
              <Text style={styles.modalText}>
                Your username is your Lastrep name. You can keep sharing off.
              </Text>
              <NotebookTextInput
                accessibilityLabel="Username"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={24}
                value={name}
                onChangeText={(value) => {
                  setReview(null);
                  setName(value);
                  setError("");
                }}
                placeholder="Choose a username"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
              </>}
              {
                <SharingButton
                  label={reviewChange ? reviewing ? "Change username" : "Review change" : "Save username"}
                  disabled={action === "unchanged"}
                  onPress={() =>
                    void run(async () => {
                      const value = normalizeSharingUsername(name);
                      if (!validSharingUsername(value))
                        throw Error(
                          "Use 3 to 24 letters, numbers, dots or underscores.",
                        );
                      if (action === "review") {
                        setReview({ previous: username, next: value });
                        return;
                      }
                      try {
                        await sharingCall("username", { username: value });
                      } catch (error) {
                        if (mounted.current) setReview(null);
                        const suggestion = (error as { details?: { suggestedUsername?: unknown } } | null)?.details?.suggestedUsername;
                        if (mounted.current && typeof suggestion === "string" && validSharingUsername(suggestion)) {
                          setName(suggestion);
                          throw Error("That username is taken. Review the suggestion or enter another username.");
                        }
                        throw error;
                      }
                      if (mounted.current) onUsernameSaved(value);
                    })
                  }
                  primary={true}
                  busy={busy}
                />
              }
              {reviewing && <SharingButton label="Go back" busy={busy} onPress={() => setReview(null)} />}
            </>
          ) : step === "center" ? (
            <>
              <View style={styles.answerRow}>
                {(["Inbox", "Requests", "Sent"] as const).map((kind) => {
                  const count =
                    kind === "Inbox"
                      ? unreadCount
                      : kind === "Requests"
                        ? requestCount
                        : 0;
                  return (
                    <Pressable
                      key={kind}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: tab === kind }}
                      style={[
                        styles.answerChip,
                        { minHeight: 44, minWidth: 44, justifyContent: "center" },
                        tab === kind && styles.answerChipActive,
                      ]}
                      disabled={busy}
                      onPress={() => {
                        setAccepted(null);
                        setTab(kind);
                        setPageSize(40);
                        setError("");
                        setFeedback("");
                      }}
                    >
                      <Text
                        style={[
                          styles.answerText,
                          tab === kind && styles.answerTextActive,
                        ]}
                      >
                        {kind}
                        {count ? ` (${count})` : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <ScrollView
                style={{ maxHeight: Math.max(72, centerHeight - 180), flexGrow: 0 }}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
              >
                {(!listState || listState.state === "retrying") && <Text style={styles.muted}>Loading shared plans…</Text>}
                {listState?.state === "cached" && (
                  <Text style={styles.muted}>{visible.length ? "Showing saved results. Checking for updates…" : "Waiting for a connection to check for shared plans…"}</Text>
                )}
                {listState?.state === "failed" && (
                  <View style={{ gap: 12 }}>
                    <Text accessibilityRole="alert" style={{ color: colors.danger }}>
                      Couldn’t load {tab}. {visible.length ? "Showing previous results." : "Check your connection."}
                    </Text>
                    <SharingButton label="Retry" busy={busy} onPress={() => {
                      setListCache(cache => ({ ...cache, [listSlot]: { ...listState, state: "retrying" } }));
                      setRetryTick(tick => tick + 1);
                    }} />
                  </View>
                )}
                {emptyState && !busy && (
                  emptyState === "off" ? (
                    <View style={{ gap: 12 }}>
                      <Text style={styles.modalText}>Sharing is off. Turn it on in Settings to receive workouts and programs.</Text>
                      <SharingButton label="Open settings" busy={busy} onPress={() => {
                        onClose();
                        router.push("/(tabs)/settings");
                      }} />
                    </View>
                  ) : (
                    <Text style={styles.modalText}>{emptyState}</Text>
                  )
                )}
                {visible.map((item, itemIndex) => {
                  const request = "sender" in item && item.status === "request";
                  const Summary = request ? View : Pressable;
                  const receipts = "recipients" in item ? receiptSummary(item.recipients) : null;
                  return (
                    <View
                      key={item.id}
                      style={{
                        paddingVertical: 12,
                        borderBottomWidth: itemIndex < visible.length - 1 ? 1 : 0,
                        borderBottomColor: colors.rule,
                        gap: 12,
                        flexDirection: request && inlineRequestActions ? "row" : "column",
                      }}
                    >
                      <Summary
                        accessible
                        accessibilityLabel={sharingRowLabel(item)}
                        {...(request ? {} : {
                          disabled: busy,
                          accessibilityRole: "button" as const,
                          accessibilityState: { disabled: busy },
                          onPress: () => openItem(item),
                        })}
                        style={{ minHeight: 48, gap: 8, paddingVertical: 4, ...(request && inlineRequestActions ? { flex: 1, minWidth: 0 } : {}) }}
                      >
                        <Text style={styles.muted}>
                          {"sender" in item && item.unread && <Text style={{ color: colors.accent }}>Unread · </Text>}
                          {item.kind === "program" ? "Program" : "Workout"}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={[styles.sectionTitle, { flex: 1, marginBottom: 0 }]}>{item.title}</Text>
                          {!request && <ChevronRight size={20} color={colors.muted} strokeWidth={1.5} />}
                        </View>
                        {"sender" in item ? (
                            <Text style={styles.muted}>{displayIdentity(item.sender)}</Text>
                          ) : (
                            <View style={{ gap: 8 }}>
                              {receipts && <Text style={styles.modalText}>{receipts}</Text>}
                              {item.recipients.map((person) => {
                                const viewed = person.status === "viewed";
                                const delivered = viewed || person.status === "inbox";
                                const StatusIcon = viewed ? CheckCheck : delivered ? Check : Clock3;
                                const label = receiptLabel(person.status);
                                return <View key={person.uid} style={{ gap: 2 }}>
                                  <Text style={styles.muted}>{displayIdentity(person)}</Text>
                                  <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }} accessibilityLabel={`${displayIdentity(person)}: ${label}`}>
                                    <StatusIcon size={16} color={viewed ? colors.accent : colors.muted} strokeWidth={1.7}/>
                                    <Text style={styles.muted}>{label}</Text>
                                  </View>
                                </View>;
                              })}
                            </View>
                        )}
                        <Text style={styles.muted}>
                          {new Date(item.createdAtMs).toLocaleString()}
                        </Text>
                      </Summary>
                      {request ? (
                        <View style={{ flexDirection: "row", gap: inlineRequestActions ? 4 : 12, alignSelf: inlineRequestActions ? "center" : "stretch" }}>
                          {([
                            { action: "accept", label: "Accept", Icon: Check },
                            { action: "decline", label: "Decline", Icon: X },
                            { action: "block", label: "Block", Icon: Ban },
                          ] as const).map(({ action, label, Icon }) => (
                            <Pressable
                              key={action}
                              accessibilityRole="button"
                              accessibilityLabel={action === "block" ? `Block sender ${displayIdentity(item.sender)}` : `${label} sharing request from ${displayIdentity(item.sender)}`}
                              disabled={busy}
                              onPress={() => {
                                if (action !== "block") return respond(item, action);
                                setError("");
                                setFeedback("");
                                setAccepted(null);
                                setBlockTarget(item);
                              }}
                              style={{ ...(inlineRequestActions ? { width: 48 } : { flex: 1 }), minWidth: 48, minHeight: 56, paddingVertical: 4, alignItems: "center", gap: 6, opacity: busy ? 0.5 : 1 }}
                            >
                              <Icon size={22} strokeWidth={1.7} color={action === "accept" ? colors.accent : colors.muted} />
                              <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>{label}</Text>
                            </Pressable>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
                {listState?.hasMore && (
                  <SharingButton
                    label={"Show more"}
                    onPress={() => setPageSize((size) => size + 40)}
                    busy={busy}
                  />
                )}
              </ScrollView>
            </>
          ) : step === "people" ? (
            <>
              <Text style={styles.modalText}>
                Find people who have turned on sharing.
              </Text>
              <NotebookTextInput
                accessibilityLabel="Search people"
                autoCapitalize="none"
                placeholder="Search by username"
                placeholderTextColor={colors.muted}
                editable={!busy}
                value={query}
                onChangeText={(value) => {
                  setQuery(value);
                  setError("");
                }}
                style={styles.input}
              />
              {!!selected.length && <View style={styles.answerRow}>
                {selected.map((p) => (
                  <Pressable
                    key={p.uid}
                    accessibilityRole="button"
                    disabled={busy}
                    accessibilityState={{ disabled: busy }}
                    accessibilityLabel={`Remove ${displayIdentity(p)}`}
                    style={styles.answerChip}
                    onPress={() => {
                      if (!locked.current) setSelected(all => changeRecipients(all, p, false));
                    }}
                  >
                    <Text style={styles.answerText}>{displayIdentity(p)} ×</Text>
                  </Pressable>
                ))}
              </View>}
              {selected.length >= SHARING_LIMITS.recipients && (
                <Text accessibilityLiveRegion="polite" style={styles.muted}>Limit of {SHARING_LIMITS.recipients} people reached. Remove someone to add another person.</Text>
              )}
              {!!people.length && <ScrollView
                style={{ maxHeight: 300 }}
                keyboardShouldPersistTaps="handled"
              >
                {people.map(person => {
                  const checked = selected.some(other => other.uid === person.uid);
                  const disabled = busy || (!checked && selected.length >= SHARING_LIMITS.recipients);
                  return (
                    <Pressable
                      key={person.uid}
                      disabled={disabled}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled }}
                      style={[styles.pickerRow, disabled && styles.disabled]}
                      onPress={() => {
                        if (!locked.current) setSelected(all => changeRecipients(all, person, !checked));
                      }}
                    >
                      <Text style={styles.pickerText}>{checked ? "✓ " : ""}{displayIdentity(person)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>}
              {query.trim().replace(/^@/, "").length >= 2 && searchResult.query === query && !people.length && (
                <Text style={styles.muted}>No people found.</Text>
              )}
              <Text style={styles.muted}>{sendNotice ?? `Each person receives a separate ${planWord}.`}</Text>
              <SharingButton
                label={selected.length > 1 ? `Send ${planWord} to ${selected.length} people` : `Send ${planWord}`}
                onPress={send}
                primary
                disabled={!sharingEnabled || !selected.length}
                busy={busy}
              />
              {
                <SharingButton
                  label={"Back"}
                  onPress={close}
                  busy={busy}
                />
              }
            </>
          ) : step === "result" ? (
            <>
              <Text style={styles.muted}>
                {outcomes.length === 1 && outcomes[0].status === "inbox"
                  ? `They'll find your ${planWord} in their Inbox.`
                  : outcomes.length === 1 && outcomes[0].status === "request"
                    ? "They'll see your request in Sharing."
                    : outcomes.length === 1 && outcomes[0].status === "awaiting-acceptance"
                      ? `You can send another ${planWord} after they accept your request.`
                    : outcomes.some((person) => person.status === "inbox" || person.status === "request")
                      ? "Each person gets a separate copy. See their status below."
                      : "This plan was not sent. You can try again from the preview."}
              </Text>
              <View style={{ gap: 10, marginTop: 6 }}>
                {outcomes.map((person) => {
                  const delivered = person.status === "inbox";
                  const requested = person.status === "request";
                  const awaiting = person.status === "awaiting-acceptance";
                  const Icon = delivered ? CheckCircle2 : requested || awaiting ? Clock3 : CircleAlert;
                  return (
                    <View key={person.uid} style={{
                      flexDirection: "row", alignItems: "center", gap: 12,
                      padding: 14, borderRadius: 12, borderWidth: 1,
                      borderColor: colors.rule, backgroundColor: colors.subtle,
                    }}>
                      <Icon size={20} color={delivered || requested ? colors.accent : awaiting ? colors.muted : colors.danger} strokeWidth={1.7} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.modalText, { fontWeight: "600" }]}>{displayIdentity(person)}</Text>
                        <Text style={styles.muted}>
                          {delivered ? "In their inbox" : requested ? "Sharing request sent" : awaiting ? "Awaiting acceptance" : "Could not send"}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </>
          ) : step === "external" ? (
            <>
              <Text style={styles.modalText}>
                {process.env.EXPO_PUBLIC_WORKOUT_SHARING_URL
                  ? `Anyone with this link can view the ${planWord} for ${SHARING_LIMITS.linkDays} days.`
                  : `This development link can open a ${planWord} in Lastrep Dev for ${SHARING_LIMITS.linkDays} days.`}
                {" "}Messages and Email open drafts for you to send.
              </Text>
              <Text style={styles.muted}>{link?.includeWeights ? "This link includes any planned weights." : "This link excludes weights."}</Text>
              {!process.env.EXPO_PUBLIC_WORKOUT_SHARING_URL && (
                <Text style={styles.muted}>
                  Some messaging apps do not open development links. A public web link is not available yet.
                </Text>
              )}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-around",
                  gap: 12,
                }}
              >
                {(
                  [
                    {
                      kind: "messages",
                      label: "Messages",
                      Icon: MessageCircle,
                    },
                    { kind: "email", label: "Email", Icon: Mail },
                    { kind: "copy", label: "Copy link", Icon: Copy },
                  ] as const
                ).map(({ kind, label, Icon }) => (
                  <Pressable
                    key={kind}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => externalDraft(kind)}
                    style={{
                      minWidth: 76,
                      minHeight: 72,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <Icon color={colors.ink} size={24} strokeWidth={1.5} />
                    <Text style={styles.modalText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <SharingButton label="More apps" onPress={() => externalDraft("chooser")} busy={busy} />
                </View>
                <View style={{ flex: 1 }}>
                  <SharingButton
                    label="Revoke link"
                    onPress={() =>
                      void run(async () => {
                        await sharingCall("revokeLink", { snapshotId: link?.snapshotId });
                        setLink(null);
                        setStep("preview");
                        setFeedback("Link revoked.");
                      })
                    }
                    busy={busy}
                  />
                </View>
              </View>
              {
                <SharingButton
                  label={"Back"}
                  onPress={close}
                  busy={busy}
                />
              }
            </>
          ) : step === "program-routine" && programRoutine ? (
            <><SharingPlanPreview plan={programRoutine.plan} showTitle={false} units={previewUnits}/><SharingButton label="Back to program" onPress={()=>setStep("preview")} busy={busy}/></>
          ) : step === "program-saved" && programPlan && savedProgram ? (
            <><View style={{gap:8}}><Text style={styles.sessionTitle}>{programPlan.title}</Text><Text style={styles.muted}>{programPlan.days.length}-day cycle · {savedProgram.routineCount} {savedProgram.routineCount === 1 ? "routine" : "routines"}</Text></View><View style={{gap:16,marginVertical:6}}><Text style={styles.modalText}>{savedProgram.created ? "Saved to My programs and My routines. Changes by the sender will not change your copies." : "This program is already in My programs. Your existing copy is unchanged."}</Text><Text style={styles.muted}>Your current program and unfinished workout are unchanged.</Text></View><SharingButton label={savedProgram.hasRun ? "View program" : "Start program"} primary onPress={()=>openSavedProgram(!savedProgram.hasRun)} busy={busy}/><SharingButton label="View in My programs" onPress={()=>openSavedProgram()} busy={busy}/><SharingButton label="Done" onPress={onClose} busy={busy}/></>
          ) : plan ? (
            <>
              {screen === "send" || !snapshot ? <AppGuideTip inDialog topic="sharing" id={`share-${planWord}`} title={`Share your ${planWord}`}>Send it to someone in Lastrep, or create a link they can open.</AppGuideTip> : !sentPreview && programPlan ? <AppGuideTip inDialog topic="sharing" id="receive-program" title="Keep this program">Save to My programs adds your own copy. After saving, you can choose Start program when you are ready to use it.</AppGuideTip> : null}
              {snapshot && !sentPreview && !programPlan && (
                <Text style={[styles.muted, { fontSize: 14, lineHeight: 20 }]}>
                  From {displayIdentity(snapshot.sender)}
                </Text>
              )}
              {outgoing && isSharedProgram(outgoing) ? <SharingProgramPreview plan={outgoing} sender={snapshot && !sentPreview ? snapshot.sender : undefined} onRoutine={(key)=>{setProgramRoutineKey(key);setStep("program-routine");}}/> : outgoing ? <SharingPlanPreview plan={outgoing} showTitle={!receivedWorkout} units={previewUnits}/> : null}
              {screen === "send" || !snapshot ? (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text style={[styles.modalText, { flex: 1 }]}>Include weights</Text>
                    <Switch
                      accessibilityLabel="Include weights"
                      trackColor={overlayPalette ? { false: colors.border, true: colors.accent } : undefined}
                      thumbColor={overlayPalette ? colors.surface : undefined}
                      disabled={busy}
                      value={includeWeights}
                      onValueChange={value => { if (!locked.current) setIncludeWeights(value); }}
                    />
                  </View>
                  {
                    <SharingButton
                      label={"Send in Lastrep"}
                      onPress={() => {
                        setStep("people");
                      }}
                      primary={true}
                      disabled={!sharingEnabled}
                      busy={busy}
                    />
                  }
                  {sendNotice && <Text style={styles.muted}>{sendNotice}</Text>}
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    {!programPlan && <View style={{ flex: 1 }}>
                      <SharingButton label="Edit workout" onPress={() => setStep("edit")} busy={busy} />
                    </View>}
                    <View style={{ flex: 1 }}>
                      <SharingButton label="Share a link" onPress={createLink} busy={busy} />
                    </View>
                  </View>
                </>
              ) : sentPreview ? (
                <>
                  <Text style={styles.muted}>
                    {(selectedItem as SharingSent).recipients
                      .map((p) => displayIdentity(p))
                      .join(", ")}
                  </Text>
                  {!programPlan &&
                    <SharingButton
                      label={"Edit workout"}
                      disabled={!!programPlan}
                      onPress={() => {
                        setSelected((selectedItem as SharingSent).recipients);
                        setStep("edit");
                      }}
                      busy={busy}
                    />
                  }
                  {
                    <SharingButton
                      label={"Send again"}
                      disabled={!sharingEnabled}
                      onPress={() => {
                        setSelected((selectedItem as SharingSent).recipients);
                        setQuery("");
                        setStep("people");
                      }}
                      busy={busy}
                    />
                  }
                  {sendNotice && <Text style={styles.muted}>{sendNotice}</Text>}
                </>
              ) : (
                <>
                  {uid ? (
                    <SharingButton
                      label={programPlan ? "Save to My programs" : "Use for a new workout"}
                      onPress={programPlan ? saveSharedProgram : useWorkout}
                      primary={true}
                      busy={busy}
                    />
                  ) : (
                    <SharingButton
                      label={`Sign in to use this ${planWord}`}
                      onPress={() => {
                        onSignInRequested();
                        onClose();
                        router.push("/auth/sign-in");
                      }}
                      primary
                      busy={busy}
                    />
                  )}
                  {uid && !programPlan && (
                    <SharingButton
                      label="Save to My routines"
                      onPress={saveRoutine}
                      busy={busy}
                    />
                  )}
                </>
              )}
              {screen === "center" && !receivedWorkout && (
                <SharingButton
                  label={"Back"}
                  onPress={backToSharing}
                  busy={busy}
                />
              )}
            </>
          ) : (
            !busy &&
            !error && (
              <Text style={styles.modalText}>
                This shared plan is unavailable.
              </Text>
            )
          )}
          {step !== "center" && status}
          </View>
        </>
      )}
    </WorkoutModalShell>
  );
}

function SharingButton({
  label,
  onPress,
  primary = false,
  disabled = false,
  busy,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  busy: boolean;
}) {
  const styles = useNotebookStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        primary ? styles.primaryButton : styles.secondaryButton,
        (busy || disabled) && styles.disabled,
      ]}
    >
      <Text style={primary ? styles.primaryText : styles.secondaryText}>
        {label}
      </Text>
    </Pressable>
  );
}
