import { queryOptions } from "@tanstack/react-query";
import { getPanelGoals } from "./goals.functions";

export const panelGoalsQuery = queryOptions({
  queryKey: ["panel-goals"],
  queryFn: () => getPanelGoals(),
  staleTime: 60_000,
  retry: false,
});