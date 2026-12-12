import type { ComponentPropsWithRef } from "react";

export type NativeSelectProps = ComponentPropsWithRef<"select">;

/** Use native option children for form submission, reset, validation and mobile pickers. */
export function NativeSelect(props: NativeSelectProps) {
  return <select {...props} data-eld-native-select="" />;
}
