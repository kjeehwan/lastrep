import React, { useContext, useEffect, useState } from "react";
import { Keyboard, Modal, Pressable, StyleSheet, View, type ModalProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { popupBottomSpace } from "./popupGeometry";
import { useNotebook } from "./Notebook";
import { NotebookSystemBars } from "./NotebookSystemBars";

/** Keep every notebook sheet inside system bars, including Android three-button navigation. */
type NotebookModalProps = Omit<ModalProps, "onRequestClose"> & {
  onRequestClose: () => void;
  dismissOnBackdropPress?: boolean;
  /** Forms with their own Cancel action can keep the full-screen target out of touch exploration. */
  hideBackdropFromAccessibility?: boolean;
  /** Draw the scrim outside the safe-area and tab padding. Leave the child backdrop clear. */
  dimBackground?: boolean;
};

export function NotebookModal({ children, dismissOnBackdropPress = true, hideBackdropFromAccessibility, dimBackground, ...props }: NotebookModalProps) {
  const { dark, colors } = useNotebook();
  const insets = useSafeAreaInsets();
  const tabs = useContext(BottomTabBarHeightContext);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  // Full-screen layout Views must let empty-space taps reach the sibling backdrop.
  // The content card remains a normal hit-test surface; its controls keep their taps.
  const content = React.Children.map(children, (child) => React.isValidElement<{ pointerEvents?: "box-none" }>(child) && child.type === View
    ? React.cloneElement(child, { pointerEvents: "box-none" }) : child);
  return <Modal {...props}><View style={{ flex: 1, backgroundColor: dimBackground ? colors.overlay : undefined }}>
    <NotebookSystemBars darkIcons={!dark} />
    {dismissOnBackdropPress ? <Pressable style={StyleSheet.absoluteFill}
      {...(hideBackdropFromAccessibility
        ? { accessible: false, focusable: false, importantForAccessibility: "no-hide-descendants" as const }
        : { accessibilityRole: "button" as const, accessibilityLabel: "Dismiss popup outside content" })}
      onPress={props.onRequestClose} /> : null}
    <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top, paddingBottom: popupBottomSpace(insets.bottom, tabs, keyboardVisible), paddingLeft: insets.left, paddingRight: insets.right }}>{content}</View>
  </View></Modal>;
}
