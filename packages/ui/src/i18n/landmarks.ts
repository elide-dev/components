import { useMessages } from "./context";
import { useLocale } from "./locale-context";
import { en } from "./messages";

/** Keep the policy local to landmark names. Visible labels always use the active catalog. */
export function useLandmarkMessages() {
  const messages = useMessages();
  return useLocale().translateLandmarks === false ? en : messages;
}
