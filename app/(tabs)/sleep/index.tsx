import React from "react";
import { NotebookProvider, useOverlayPalette } from "../../../src/ui/notebook/Notebook";
import { SleepScreen } from "../../../src/sleep/SleepScreen";

export default function SleepIndex() {
  return <NotebookProvider palette={useOverlayPalette()}><SleepScreen /></NotebookProvider>;
}
