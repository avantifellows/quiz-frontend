import { useToast, TYPE } from "vue-toastification";
import type { ToastOptions } from "vue-toastification/dist/types/types";

type Toast = ReturnType<typeof useToast>;

// Guidance toasts (marked for review, last question, time warning, max questions) are tips the
// student can lose; error toasts ("Answer not saved") are not, so they never go through here.
const shownIds = new Set<string>();

/** Shows a guidance toast. If one with the same id is on screen, it is replaced, not stacked. */
export function showGuidanceToast(
  toast: Toast,
  id: string,
  type: TYPE,
  content: string,
  options: ToastOptions
) {
  shownIds.add(id);
  // true: create it when it isn't on screen; otherwise the text changes and its countdown restarts
  toast.update(id, { content, options: { ...options, type } as ToastOptions }, true);
}

/** Closes every guidance toast (they would cover the end-test summary); errors stay. */
export function dismissGuidanceToasts(toast: Toast) {
  shownIds.forEach((id) => toast.dismiss(id));
  shownIds.clear();
}
