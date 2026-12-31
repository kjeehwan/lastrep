import type { ViewProps } from "react-native";

export const ratingMidpoint = 5;

export function ratingValue(value: number | null) {
  return { text: value === null ? "Not recorded" : value + " out of 10" };
}

// Android's SeekBar adds a percentage even for an untouched thumb. Give TalkBack
// one adjustable control with a text-only value and leave dragging to the native slider.
export function androidRatingProps(
  name: string, value: number | null, disabled: boolean, adjust: (action: string) => void,
): ViewProps {
  return {
    accessible: true,
    accessibilityRole: "adjustable",
    accessibilityLabel: name,
    accessibilityValue: ratingValue(value),
    accessibilityState: { disabled },
    accessibilityActions: disabled ? [] : [
      ...(value === 10 ? [] : [{ name: "increment" }]),
      ...(value === 0 ? [] : [{ name: "decrement" }]),
      ...(value === null ? [{ name: "activate", label: "Set to 5 out of 10" }] : []),
    ],
    onAccessibilityAction: ({ nativeEvent }) => {
      if (!disabled) adjust(nativeEvent.actionName);
    },
  };
}

/** The untouched thumb rests at five, but only an explicit action records a rating. */
export function adjustRecoveryRating(value: number | null, action: string) {
  if (action === "activate" && value === null) return ratingMidpoint;
  if (action === "increment") return Math.min(10, (value ?? ratingMidpoint) + 1);
  if (action === "decrement") return Math.max(0, (value ?? ratingMidpoint) - 1);
  return value;
}
