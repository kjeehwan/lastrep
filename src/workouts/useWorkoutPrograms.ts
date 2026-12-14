import { useEffect, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "../config/firebaseConfig";
import { normalizeProgramRecord, sortPrograms, type ProgramRecord, type ProgramRun } from "./programFlow";
import { migrateLegacyProgram, reconcileStoredProgramCalendar, runRef } from "./programStore";

export function useWorkoutPrograms(uid: string | null) {
  const [snapshot,setSnapshot] = useState<{uid:string;programs:ProgramRecord[];loaded:boolean;activeKnown:boolean;activeId:string|null;error:string|null}|null>(null);
  const [runSnapshot,setRunSnapshot] = useState<{key:string;run:ProgramRun|null}|null>(null);
  const [attempt,retry] = useState(0);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    let stopPrograms = () => undefined as void, stopUser = () => undefined as void;
    const initial = {uid,programs:[] as ProgramRecord[],loaded:false,activeKnown:false,activeId:null as string|null,error:null as string|null};
    const error = (message:string) => { if(alive) setSnapshot(previous=>({...previous?.uid===uid?previous:initial,error:message})); };
    void migrateLegacyProgram(uid).then(() => {
      if (!alive) return;
      stopPrograms = onSnapshot(collection(db,"users",uid,"workoutPrograms"), documents => {
        if(!alive)return;
        const programs = documents.docs.flatMap(item=>{
          const program=normalizeProgramRecord(item.id,item.data());return program?[program]:[];
        });
        setSnapshot(previous=>({...previous?.uid===uid?previous:initial,programs,loaded:true}));
      },()=>error("Couldn't load your programs. Try again."));
      stopUser = onSnapshot(doc(db,"users",uid),document=>{
        if(alive)setSnapshot(previous=>({...previous?.uid===uid?previous:initial,activeKnown:true,activeId:document.data()?.activeWorkoutProgramId??null}));
      },()=>error("Couldn't load your active program."));
    }).catch(()=>error("Couldn't load your programs. Your saved data is unchanged."));
    return()=>{alive=false;stopPrograms();stopUser();};
  },[uid,attempt]);
  const current=snapshot?.uid===uid?snapshot:null;
  const active=current?.programs.find(program=>program.id===current.activeId&&!program.deleting)??null;
  const runKey=uid&&active?.runId?`${uid}:${active.id}:${active.runId}`:null;
  useEffect(()=>{
    if(!uid||!active?.runId||!runKey)return;
    let alive=true,generation=0;
    const stop=onSnapshot(runRef(uid,active.id,active.runId),document=>{
      const request=++generation;
      const run=document.exists()?document.data() as ProgramRun:null;
      if(!run||Object.values(run.marks).every(mark=>mark.status!=="completed"||mark.completionDateVersion===1)){if(alive)setRunSnapshot({key:runKey,run});return;}
      void reconcileStoredProgramCalendar(uid,active.id,active.runId!).then(corrected=>{
        if(alive&&request===generation)setRunSnapshot({key:runKey,run:corrected});
      }).catch(()=>{
        if(!alive||request!==generation)return;
        setRunSnapshot({key:runKey,run});
        setSnapshot(previous=>previous?.uid===uid?{...previous,error:"Couldn't check the program dates. Reconnect and try again."}:previous);
      });
    },()=>{
      setSnapshot(previous=>previous?.uid===uid?{...previous,error:"Couldn't load the program schedule."}:previous);
    });
    return()=>{alive=false;stop();};
  },[uid,active?.id,active?.runId,runKey,attempt]);
  return {programs:sortPrograms(current?.programs??[],current?.activeId??null),activeId:current?.activeId??null,active,
    run:runSnapshot?.key===runKey?runSnapshot?.run??null:null,error:current?.error??null,loaded:Boolean(current?.loaded && current.activeKnown),retry: () => {
      setSnapshot(previous => previous?.uid === uid ? { ...previous, error: null } : previous);
      retry(value => value + 1);
    }};
}
