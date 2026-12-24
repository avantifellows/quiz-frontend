import { TYPE } from "vue-toastification";
import {
  dismissGuidanceToasts,
  showGuidanceToast,
} from "@/services/Functional/GuidanceToasts";

describe("GuidanceToasts", () => {
  const toast = { update: jest.fn(), dismiss: jest.fn(), clear: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  it("shows a toast under its id, creating or replacing it", () => {
    showGuidanceToast(toast as any, "max-questions", TYPE.WARNING, "text", { timeout: 7000 });
    expect(toast.update).toHaveBeenCalledWith(
      "max-questions",
      { content: "text", options: { type: TYPE.WARNING, timeout: 7000 } },
      true
    );
  });

  it("dismisses only guidance toasts, so errors stay", () => {
    showGuidanceToast(toast as any, "max-questions", TYPE.WARNING, "a", {});
    showGuidanceToast(toast as any, "last-question", TYPE.SUCCESS, "b", {});
    dismissGuidanceToasts(toast as any);
    expect(toast.dismiss.mock.calls).toEqual([["max-questions"], ["last-question"]]);
    expect(toast.clear).not.toHaveBeenCalled();
  });
});
