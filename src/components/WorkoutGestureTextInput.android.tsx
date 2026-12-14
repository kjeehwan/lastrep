import { useNotebook } from "../ui/notebook/Notebook";
import React, { forwardRef } from "react";
import {
  TextInputProps,
  requireNativeComponent,
} from "react-native";

type NativeProps = TextInputProps;

const NativeWorkoutGestureTextInput =
  requireNativeComponent<NativeProps>("WorkoutGestureTextInput");

const WorkoutGestureTextInput = forwardRef<any, TextInputProps>(
  ({ onChangeText, onChange, ...rest }, ref) => {
    const { colors } = useNotebook();
    return (
    <NativeWorkoutGestureTextInput
      ref={ref}
      {...rest}
      style={[rest.style, { backgroundColor: colors.input, color: colors.ink }]}
      disableFullscreenUI
      onChange={(event) => {
        onChange?.(event);
        onChangeText?.(event.nativeEvent?.text ?? "");
      }}
    />
  ); }
);

WorkoutGestureTextInput.displayName = "WorkoutGestureTextInput";

export default WorkoutGestureTextInput;
