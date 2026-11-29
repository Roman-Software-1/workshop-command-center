import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { AuthProvider, useAccount } from "@/components/account/AuthProvider";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), invalidate: vi.fn(), invalidateQueries: vi.fn(), unsubscribe: vi.fn(),
  listener: null as ((event: AuthChangeEvent, session: Session | null) => void) | null,
}));
const router = { invalidate: mocks.invalidate };
const queryClient = { invalidateQueries: mocks.invalidateQueries };
vi.mock("@tanstack/react-router", () => ({ useRouter: () => router }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => queryClient }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  getUser: mocks.getUser,
  onAuthStateChange: (listener: typeof mocks.listener) => {
    mocks.listener = listener;
    return { data: { subscription: { unsubscribe: mocks.unsubscribe } } };
  },
} } }));

function AccountProbe() {
  const { user } = useAccount();
  return <output data-testid="identity">{user?.id ?? "signed-out"}</output>;
}
const success = { data: { user: { id: "owner" } }, error: null };
const unavailable = { data: { user: null }, error: { name: "AuthRetryableFetchError", status: 503 } };
const flush = async () => { await act(async () => { await Promise.resolve(); }); };

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); mocks.listener = null; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Remembered workshop sign-in recovery", () => {
  it("recovers the same owner after a temporary startup failure without another login", async () => {
    mocks.getUser.mockResolvedValueOnce(unavailable).mockResolvedValue(success);
    render(<AuthProvider><AccountProbe /></AuthProvider>);
    await flush();
    expect(screen.getByTestId("identity")).toHaveTextContent("signed-out");
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(screen.getByTestId("identity")).toHaveTextContent("owner");
  });

  it("rechecks the owner when connectivity returns", async () => {
    mocks.getUser.mockResolvedValueOnce(unavailable).mockResolvedValue(success);
    render(<AuthProvider><AccountProbe /></AuthProvider>);
    await flush();
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(screen.getByTestId("identity")).toHaveTextContent("owner");
  });

  it("does not resurrect an old verification result after explicit sign-out", async () => {
    let finish: ((value: typeof success) => void) | undefined;
    mocks.getUser.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    render(<AuthProvider><AccountProbe /></AuthProvider>);
    act(() => { mocks.listener?.("SIGNED_OUT", null); });
    await act(async () => { finish?.(success); });
    expect(screen.getByTestId("identity")).toHaveTextContent("signed-out");
    expect(mocks.invalidateQueries).not.toHaveBeenCalled();
  });
});