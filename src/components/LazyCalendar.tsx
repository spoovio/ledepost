import { lazy, Suspense, type ComponentProps } from "react";

// The date picker is only needed when someone opens the time-range filter,
// so it is downloaded on demand instead of with the first page load.
const Calendar = lazy(() => import("@/components/ui/calendar").then((m) => ({ default: m.Calendar })));

export default function LazyCalendar(props: ComponentProps<typeof Calendar>) {
  return (
    <Suspense fallback={<div className="h-[290px]" aria-hidden="true" />}>
      <Calendar {...props} />
    </Suspense>
  );
}
