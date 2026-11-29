import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlayerAction } from "@/lib/spotify-core";

const service = vi.hoisted(() => ({ control: vi.fn(), fetchDetails: vi.fn(), getOwnerId: vi.fn() }));

vi.mock("@/lib/spotify.server", () => ({
  ...service, fetchNowPlaying: vi.fn(), fetchUpNext: vi.fn(),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: "require-sign-in" }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: vi.fn() }));
// Execute the same validators, middleware boundary and handlers without the Vite transform.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let protectedCall = false;
    let validate = (input: unknown): unknown => input;
    const builder = {
      middleware: () => { protectedCall = true; return builder; },
      inputValidator: (fn: typeof validate) => { validate = fn; return builder; },
      handler: (fn: (args: { data: unknown; context: { userId: string } }) => unknown) =>
        async (args?: { data?: unknown }) => {
          if (protectedCall) throw new Error("Sign in required");
          return fn({ data: validate(args?.data), context: { userId: "" } });
        },
    };
    return builder;
  },
}));

import { getPlayerDetails, spotifyControl, startSpotifyAuth } from "@/lib/spotify.functions";

beforeEach(() => vi.clearAllMocks());

describe("public Spotify controls", () => {
  const actions: PlayerAction[] = [
    { action: "play" }, { action: "pause" }, { action: "next" }, { action: "previous" },
    { action: "shuffle", on: true }, { action: "repeat", mode: "track" },
    { action: "seek", ms: 12000 }, { action: "volume", percent: 40 },
    { action: "device", id: "workshop-speaker" },
    { action: "playlist", uri: "spotify:playlist:abc123" }, { action: "like" }, { action: "unlike" },
  ];
  it.each(actions)("allows signed-out $action", async (data) => {
    await expect(spotifyControl({ data })).resolves.toEqual({ ok: true });
    expect(service.control).toHaveBeenCalledWith(data);
    expect(service.getOwnerId).not.toHaveBeenCalled();
  });

  it("loads music settings without sign-in", async () => {
    const details = { shuffle: false, repeat: "off", volume: 40, liked: false, devices: [], queue: [], playlists: [] };
    service.fetchDetails.mockResolvedValue(details);
    await expect(getPlayerDetails()).resolves.toEqual(details);
  });

  it("still requires sign-in to connect or replace the Spotify account", async () => {
    await expect(startSpotifyAuth()).rejects.toThrow("Sign in required");
    expect(service.getOwnerId).not.toHaveBeenCalled();
  });

  it("rejects an out-of-range public command before controlling Spotify", async () => {
    await expect(spotifyControl({ data: { action: "volume", percent: 101 } })).rejects.toThrow();
    expect(service.control).not.toHaveBeenCalled();
  });
});