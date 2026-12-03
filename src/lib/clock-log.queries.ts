import { queryOptions } from "@tanstack/react-query";
import { getClockEvents } from "./clock-log.functions";

export const clockEventsQuery = queryOptions({
  queryKey: ["clock", "events"],
  queryFn: () => getClockEvents(),
  staleTime: 30_000,
  refetchOnWindowFocus: "always",
  refetchOnReconnect: "always",
  retry: false,
});