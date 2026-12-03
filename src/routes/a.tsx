import { createFileRoute } from "@tanstack/react-router";
import { Frame } from "@/components/panel/Frame";
import { usePanel } from "@/components/panel/usePanel";
import { VariantA } from "@/components/panel/VariantA";
import { useSuspenseQuery } from "@tanstack/react-query";
import { rizeTotalsQuery } from "@/lib/rize.queries";
import { panelGoalsQuery } from "@/lib/goals.queries";
import { clockEventsQuery } from "@/lib/clock-log.queries";

export const Route = createFileRoute("/a")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(rizeTotalsQuery),
      context.queryClient.ensureQueryData(panelGoalsQuery),
      context.queryClient.ensureQueryData(clockEventsQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Workshop Panel — Instrument Panel" },
      { name: "description", content: "Workshop touchscreen panel, Instrument Panel style." },
      { property: "og:title", content: "Workshop Panel — Instrument Panel" },
      { property: "og:description", content: "Workshop touchscreen panel, Instrument Panel style." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const p = usePanel({ sync: true });
  const { data, dataUpdatedAt } = useSuspenseQuery(rizeTotalsQuery);
  const { data: goals } = useSuspenseQuery(panelGoalsQuery);
  const { data: events } = useSuspenseQuery(clockEventsQuery);
  return (
    <Frame status={p.status} variant="a">
      <VariantA p={p} rize={data} rizeUpdatedAt={dataUpdatedAt} weeklyGoal={goals.weeklyHours} events={events} />
    </Frame>
  );
}
