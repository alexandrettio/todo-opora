import { AreaPlanContent, type AreaPlanContext } from "./area-plan-content";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Disclosure } from "./ui";
import { orderTree } from "./tree-order";
import {
  type Api,
  labels,
  shortDate,
  previousPeriod,
  useAction,
  ErrorNotice,
  Dialog,
} from "./workspace-ui";

type PlanningItem = {
  id: string;
  title: string;
  kind: string;
  status: string;
  areas: number[];
  parent: string | null;
};
type PlanningEntry = {
  id: string;
  item: string;
  item_detail: PlanningItem;
  active: boolean;
  outcome: string;
  date: string;
};
type Planning = {
  start: string;
  end: string;
  entries: PlanningEntry[];
  suggestions: {
    item: PlanningItem;
    source_date: string;
    source_period: string;
    source_project: string | null;
  }[];
  previous: PlanningEntry[];
};
export function PlanningPanel({
  api,
  period,
  date,
  today,
  items,
  areas,
  area,
  search,
  onOpen,
  onCreate,
  context,
  renderItem,
}: {
  api: Api;
  period: "week" | "month" | "quarter";
  date: string;
  today: string;
  items: PlanningItem[];
  areas: { id: number; name: string; color: string }[];
  area: number | null;
  search: string;
  onOpen: (id: string) => void;
  onCreate?: (areas: number[]) => void;
  context: AreaPlanContext;
  renderItem: (
    id: string,
    entry?: { id: string; period: "month" | "quarter" },
  ) => ReactNode;
}) {
  const query = useQuery<Planning>({
    queryKey: ["planning", period, date],
    queryFn: () => api(`planning/?period=${period}&date=${date}`),
  });
  const { run, busy, error } = useAction(api);
  const [pick, setPick] = useState("");
  const [quarterPicker, setQuarterPicker] = useState(false);
  const b = query.data;
  const plannedIds = new Set(b?.entries.map((entry) => entry.item) || []);
  const match = (i: PlanningItem) =>
    (!area || i.areas.includes(area)) &&
    i.title.toLocaleLowerCase().includes(search.toLocaleLowerCase());
  const select = (id: string) => run(`items/${id}/plan/`, { period, date });
  const past = b ? b.end <= today : false;
  const available = items.filter(
    (i) =>
      i.status === "open" &&
      i.kind !== "idea" &&
      match(i) &&
      !b?.entries.some((e) => e.item === i.id && e.active),
  );
  const orderedAvailable = orderTree(available, (item) => item, (a, b) =>
    a.title.localeCompare(b.title, "ru"),
  );
  return (
    <>
      <ErrorNotice
        error={
          error || (query.isError ? "Не удалось загрузить предложения." : "")
        }
      />
      {b && (
        <>
          {period !== "week" && (
            <div className="content-card v2-planning-card">
              <div className="card-heading">
                <h2>Возможные дела</h2>
                <span>Предложения · без обязательств</span>
                {period === "month" && !past && (
                  <button
                    className="secondary small"
                    onClick={() => setQuarterPicker(true)}
                  >
                    Выбрать из квартала
                  </button>
                )}
              </div>
              {period === "month" && quarterPicker && (
                <QuarterPlanPicker
                  key={date}
                  suggestions={b.suggestions.filter(
                    (s) =>
                      s.item.status === "open" &&
                      s.item.kind !== "idea" &&
                      match(s.item),
                  )}
                  onSelect={select}
                  onClose={() => setQuarterPicker(false)}
                />
              )}
              {!past && (
                <form
                  className="v2-plan-picker"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (pick)
                      void select(pick)
                        .then(() => setPick(""))
                        .catch(() => {});
                  }}
                >
                  <label className="v2-sr-only" htmlFor="period-item">
                    Дело для плана
                  </label>
                  <select
                    id="period-item"
                    value={pick}
                    onChange={(e) => setPick(e.target.value)}
                    required
                  >
                    <option value="">Выбери задачу или проект</option>
                    {orderedAvailable.map(({ item, depth }) => (
                      <option key={item.id} value={item.id}>
                        {"　".repeat(depth)}
                        {item.kind === "project" ? "Проект · " : ""}
                        {item.title}
                      </option>
                    ))}
                  </select>
                  <button className="primary" disabled={busy || !pick}>
                    Добавить
                  </button>
                </form>
              )}
              {[...areas, { id: 0, name: "Без сферы", color: "#95a395" }]
                .sort(
                  (a, b) => a.name.localeCompare(b.name, "ru") || a.id - b.id,
                )
                .filter((section) => !area || section.id === area)
                .map((section) => {
                  const entries = b.entries.filter(
                    (entry) =>
                      match(entry.item_detail) &&
                      (section.id === 0
                        ? entry.item_detail.areas.length === 0
                        : entry.item_detail.areas.includes(section.id)),
                  );
                  const orderedEntries = orderTree(
                    entries,
                    (entry) => entry.item_detail,
                    (a, z) =>
                      a.item_detail.title.localeCompare(
                        z.item_detail.title,
                        "ru",
                      ),
                  );
                  return (
                    <section className="week-area-section" key={section.id}>
                      <div className="card-heading week-area-heading">
                        <h3>
                          <i style={{ background: section.color }} />
                          {section.name}
                          <span>{entries.length}</span>
                        </h3>
                        {!past && onCreate && (
                          <button
                            className="week-area-add"
                            title={`Добавить дело: ${section.name}`}
                            aria-label={`Добавить дело: ${section.name}`}
                            disabled={busy}
                            onClick={() =>
                              onCreate(section.id === 0 ? [] : [section.id])
                            }
                          >
                            <Plus size={16} />
                          </button>
                        )}
                      </div>
                      <AreaPlanContent
                        context={context}
                        areaId={section.id}
                        areaName={section.name}
                        openCount={
                          entries.filter(
                            (e) => e.active && e.item_detail.status === "open",
                          ).length
                        }
                        historyCount={
                          entries.filter(
                            (e) => !e.active || e.item_detail.status !== "open",
                          ).length
                        }
                        renderTasks={(history) =>
                          orderedEntries
                            .filter(
                              ({ item: e }) =>
                                history ===
                                (!e.active || e.item_detail.status !== "open"),
                            )
                            .map(({ item: e, depth }) => (
                              <div
                                key={e.id}
                                style={{ marginLeft: depth ? depth * 20 : 0 }}
                              >
                                {!e.active && (
                                  <span className="task-meta">
                                    Снято с плана
                                  </span>
                                )}
                                {renderItem(
                                  e.item,
                                  e.active ? { id: e.id, period } : undefined,
                                )}
                                {e.item_detail.kind === "project" && (
                                  <ProjectOpenTasks
                                    projectId={e.item}
                                    items={items}
                                    plannedIds={plannedIds}
                                    renderItem={renderItem}
                                  />
                                )}
                              </div>
                            ))
                        }
                      />
                    </section>
                  );
                })}
            </div>
          )}
          {period === "week" &&
            !!b.suggestions.filter((s) => match(s.item)).length && (
              <Disclosure
                title={
                  period === "week" ? "Из планов месяца" : "Из плана квартала"
                }
                count={b.suggestions.filter((s) => match(s.item)).length}
              >
                {b.suggestions
                  .filter((s) => match(s.item))
                  .map((s) => (
                    <div className="task-row" key={s.item.id}>
                      <button
                        className="task-content"
                        onClick={() => onOpen(s.item.id)}
                      >
                        <span className="task-title">{s.item.title}</span>
                        <span className="task-meta">
                          {labels[s.source_period]} · {shortDate(s.source_date)}
                          {s.source_project && " · шаг проекта"}
                        </span>
                      </button>
                      <button
                        className="secondary small"
                        disabled={busy || past}
                        onClick={() => void select(s.item.id).catch(() => {})}
                      >
                        В {period === "week" ? "неделю" : "месяц"}
                      </button>
                    </div>
                  ))}
              </Disclosure>
            )}
          {period !== "week" &&
            !!b.previous.filter((e) => match(e.item_detail)).length && (
              <details className="content-card v2-history">
                <summary>
                  Незавершённое из прошлых периодов · {b.previous.length}
                </summary>
                <p className="muted">
                  Перенос выполняется только по твоему выбору.
                </p>
                {b.previous
                  .filter((e) => match(e.item_detail))
                  .map((e) => (
                    <div className="task-row" key={e.id}>
                      <button
                        className="task-content"
                        onClick={() => onOpen(e.item)}
                      >
                        {e.item_detail.title}
                        <span className="task-meta">
                          {shortDate(e.date)} · {labels[period]}
                        </span>
                      </button>
                      <button
                        className="secondary small"
                        disabled={busy || past}
                        onClick={() =>
                          void run(`plans/${e.id}/transfer/`, {
                            period,
                            date,
                          }).catch(() => {})
                        }
                      >
                        Перенести сюда
                      </button>
                    </div>
                  ))}
              </details>
            )}
        </>
      )}
      {query.isPending && <p>Загружаем предложения…</p>}
    </>
  );
}
function ProjectOpenTasks({
  projectId,
  items,
  plannedIds,
  renderItem,
  ancestors = [],
}: {
  projectId: string;
  items: PlanningItem[];
  plannedIds: ReadonlySet<string>;
  renderItem: (id: string) => ReactNode;
  ancestors?: string[];
}) {
  const path = [...ancestors, projectId];
  const hasOpenTasks = (item: PlanningItem, visited: string[]): boolean => {
    if (visited.includes(item.id)) return false;
    return (
      item.status === "open" ||
      items.some(
        (child) =>
          child.parent === item.id &&
          hasOpenTasks(child, [...visited, item.id]),
      )
    );
  };
  const children = items.filter(
    (item) =>
      item.parent === projectId &&
      !plannedIds.has(item.id) &&
      hasOpenTasks(item, path),
  ).sort((a, b) => a.title.localeCompare(b.title, "ru"));
  if (!children.length) return null;
  return (
    <div className="project-children">
      {children.map((item) => (
        <div className="tree-node" key={item.id}>
          {renderItem(item.id)}
          {items.some((child) => child.parent === item.id) && (
            <ProjectOpenTasks
              projectId={item.id}
              items={items}
              plannedIds={plannedIds}
              renderItem={renderItem}
              ancestors={path}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function QuarterPlanPicker({
  suggestions,
  onSelect,
  onClose,
}: {
  suggestions: Planning["suggestions"];
  onSelect: (id: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const visible = suggestions.filter((s) =>
    s.item.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const orderedVisible = orderTree(
    visible,
    (suggestion) => suggestion.item,
    (a, b) => a.item.title.localeCompare(b.item.title, "ru"),
  );
  const ids = selected.filter((id) =>
    suggestions.some((s) => s.item.id === id),
  );
  return (
    <Dialog
      title="Выбрать дела из квартала"
      close={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (saving || !ids.length) return;
          setSaving(true);
          setError("");
          try {
            for (const id of ids) {
              await onSelect(id);
              setSelected((current) => current.filter((value) => value !== id));
            }
            onClose();
          } catch {
            setError(
              "Не удалось добавить все выбранные дела. Уже добавленные сохранены; попробуй ещё раз.",
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        <label>
          Поиск дел квартала
          <input
            autoFocus
            value={search}
            disabled={saving}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Название задачи или проекта"
          />
        </label>
        <div className="picker-list">
          {orderedVisible.map(({ item: s, depth }) => (
            <label
              className={`picker-option${depth ? " picker-option-child" : ""}`}
              style={{
                paddingLeft: depth ? `${28 + (depth - 1) * 20}px` : undefined,
              }}
              key={s.item.id}
            >
              <input
                type="checkbox"
                disabled={saving}
                checked={selected.includes(s.item.id)}
                onChange={(e) =>
                  setSelected((current) =>
                    e.target.checked
                      ? [...current, s.item.id]
                      : current.filter((id) => id !== s.item.id),
                  )
                }
              />
              <span>
                {s.item.kind === "project" ? "Проект · " : ""}
                {s.item.title}
                <span className="task-meta">
                  Квартал · {shortDate(s.source_date)}
                  {s.source_project && " · шаг проекта"}
                </span>
              </span>
            </label>
          ))}
          {!visible.length && (
            <p className="inline-empty">
              {search
                ? "Ничего не найдено"
                : "Нет доступных дел квартала: добавь их в план квартала или проверь фильтры. Дела, уже включённые в месяц, здесь не показываются."}
            </p>
          )}
        </div>
        <ErrorNotice error={error} />
        <div className="modal-actions">
          <button
            type="button"
            className="secondary"
            disabled={saving}
            onClick={onClose}
          >
            Отмена
          </button>
          <button className="primary" disabled={saving || !ids.length}>
            {saving
              ? "Добавляем…"
              : `Добавить в месяц${ids.length ? ` · ${ids.length}` : ""}`}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function LargePeriodToolbar({
  period,
  date,
  today,
  setDate,
}: {
  period: "month" | "quarter";
  date: string;
  today: string;
  setDate: (date: string) => void;
}) {
  const d = new Date(date + "T12:00:00Z");
  const title =
    period === "month"
      ? d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
      : `${Math.floor(d.getUTCMonth() / 3) + 1} квартал ${d.getUTCFullYear()}`;
  return (
    <div className="period-toolbar">
      <div className="date-controls">
        <button
          aria-label="Предыдущий период"
          onClick={() => setDate(previousPeriod(date, period, -1))}
        >
          <ChevronLeft size={16} />
        </button>
        <strong>{title}</strong>
        <button
          aria-label="Следующий период"
          onClick={() => setDate(previousPeriod(date, period, 1))}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <button className="secondary" onClick={() => setDate(today)}>
        Сегодня
      </button>
    </div>
  );
}
