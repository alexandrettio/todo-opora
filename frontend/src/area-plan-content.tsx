import type { ReactNode } from "react";
import { Repeat } from "lucide-react";
import type { Habit } from "./habits";
import { eventsForArea } from "./calendar-areas";

export type PlanEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  all_day: boolean;
  done: boolean;
  url: string;
  calendar_id: string;
};
export type AreaPlanContext = {
  events: PlanEvent[];
  calendars: { id: string; name: string }[];
  areas: { id: number; name: string }[];
  habits: Habit[];
  search: string;
  now: number;
  renderEvents: (events: PlanEvent[]) => ReactNode;
};

export function AreaPlanContent({
  context,
  areaId,
  areaName,
  openCount,
  historyCount,
  renderTasks,
}: {
  context: AreaPlanContext;
  areaId: number;
  areaName: string;
  openCount: number;
  historyCount: number;
  renderTasks: (history: boolean) => ReactNode;
}) {
  const matches = (title: string) =>
    title.toLocaleLowerCase().includes(context.search.toLocaleLowerCase());
  const events = (
    areaId
      ? eventsForArea(areaName, context.calendars, context.events)
      : context.events.filter(
          (event) =>
            !context.areas.some(
              (area) =>
                eventsForArea(area.name, context.calendars, [event]).length > 0,
            ),
        )
  ).filter((event) => matches(event.title));
  const past = (event: PlanEvent) =>
    event.done || Date.parse(event.end) <= context.now;
  const upcoming = events.filter((event) => !past(event));
  const history = events.filter(past);
  const habits = context.habits.flatMap((habit) => {
    const cells = habit.cells.filter(
      (cell) =>
        (cell.expected || cell.state !== "unrecorded") &&
        matches(cell.title) &&
        (areaId ? cell.areas.includes(areaId) : cell.areas.length === 0),
    );
    const cell = cells[cells.length - 1];
    return cell ? [{ id: habit.id, title: cell.title }] : [];
  });
  return (
    <>
      {context.renderEvents(upcoming)}
      {renderTasks(false)}
      {habits.map((habit) => (
        <div className="task-row" key={habit.id}>
          <span className="task-content">
            <span className="task-title">
              <Repeat size={16} aria-hidden="true" />
              {habit.title}
            </span>
            <span className="task-meta">Привычка</span>
          </span>
        </div>
      ))}
      {!upcoming.length && !openCount && !habits.length && (
        <p className="week-area-empty">
          В этой сфере пока нет предстоящих событий, дел и привычек
        </p>
      )}
      {(history.length > 0 || historyCount > 0) && (
        <details className="area-plan-history">
          <summary>
            Прошедшие события и выполненные дела ·{" "}
            {history.length + historyCount}
          </summary>
          {context.renderEvents(history)}
          {renderTasks(true)}
        </details>
      )}
    </>
  );
}
