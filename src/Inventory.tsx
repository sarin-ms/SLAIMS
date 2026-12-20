import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowRight,
  Box,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Search,
  SlidersHorizontal,
  Tags,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import type {
  Condition,
  Lab,
  LabelPreview,
  Session,
} from "../shared/contracts";
import { request, type Equipment } from "./api";
import { Modal, Problem, Status } from "./ui";

const states = {
  all: { title: "Registered assets", Icon: Box },
  working: { title: "Working", Icon: CircleCheck },
  in_repair: { title: "In repair", Icon: Wrench },
  faulty: { title: "Faulty", Icon: TriangleAlert },
};
type Filter = "all" | Condition;
const filters = Object.keys(states) as Filter[];
type Collection = { assets: Equipment[]; labs: Lab[] };

function Summary({
  assets,
  active,
  select,
}: {
  assets: Equipment[];
  active?: Filter;
  select?: (value: Filter) => void;
}) {
  return (
    <div className="summary">
      {filters.map((key) => {
        const { title, Icon } = states[key];
        const count =
          key === "all"
            ? assets.length
            : assets.filter((a) => a.condition === key).length;
        const content = (
          <>
            <span>{title}</span>
            <b>{count}</b>
            <span className={"tile " + key}>
              <Icon />
            </span>
          </>
        );
        return select ? (
          <button
            key={key}
            className="metric"
            aria-pressed={active === key}
            onClick={() => select(active === key ? "all" : key)}
          >
            {content}
          </button>
        ) : (
          <div key={key} className="metric">
            {content}
          </div>
        );
      })}
    </div>
  );
}

function Badge({ condition }: { condition: Condition }) {
  return (
    <span className={"badge " + condition}>
      <i />
      {states[condition].title}
    </span>
  );
}

function Picture({ asset }: { asset: Equipment }) {
  return (
    <img
      className="equipment"
      alt=""
      src={"/equipment/" + asset.kind + ".svg"}
    />
  );
}

const features = tableFeatures({});
const column = createColumnHelper<typeof features, Equipment>();
const columns = column.columns([
  column.accessor("name", {
    header: "Equipment",
    cell: ({ row: { original: a } }) => (
      <div className="equipment-name">
        <Picture asset={a} />
        <span>
          <button className="view" aria-label={"View " + a.name + " " + a.tag}>
            {a.name}
          </button>
          <small>{a.model}</small>
        </span>
      </div>
    ),
  }),
  column.accessor("tag", { header: "Asset ID" }),
  column.accessor((a) => a.lab.name, {
    id: "lab",
    header: "Laboratory",
    cell: ({ row: { original: a } }) => (
      <span className="location">
        {a.lab.name}
        <small>{a.location}</small>
      </span>
    ),
  }),
  column.accessor("condition", {
    header: "Condition",
    cell: ({ row }) => <Badge condition={row.original.condition} />,
  }),
]);

function EquipmentList({
  rows,
  view,
}: {
  rows: Equipment[];
  view: (asset: Equipment) => void;
}) {
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (asset) => asset.id,
  });
  return (
    <table aria-label="Equipment records">
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => (
              <th key={header.id} scope="col">
                <table.FlexRender header={header} />
              </th>
            ))}
            <th aria-label="Details" />
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id} onClick={() => view(row.original)}>
            {row.getAllCells().map((cell) => (
              <td key={cell.id}>
                <table.FlexRender cell={cell} />
              </td>
            ))}
            <td aria-hidden="true">
              <ChevronRight />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Inventory({
  assets,
  session,
  labs,
}: Collection & { session: Session }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState("default");
  const [text, setText] = useState("");
  const [detail, setDetail] = useState<string>();
  const [label, setLabel] = useState<string>();
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.target instanceof HTMLInputElement ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      search.current?.focus();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  const query = text.trim().toLowerCase();
  const invalid = text.length > 80;
  const rows = useMemo(() => {
    const results = assets.filter(
      (a) =>
        (filter === "all" || filter === a.condition) &&
        [a.name, a.tag, a.model, a.location].some((field) =>
          field.toLowerCase().includes(query),
        ),
    );
    if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "tag") results.sort((a, b) => a.tag.localeCompare(b.tag));
    return results;
  }, [assets, query, filter, sort]);
  const selected = assets.find((a) => a.id === detail);
  const printable = assets.filter((a) => a.lab.canPreviewLabels);
  const preview = printable.find((a) => a.id === label);
  const reset = () => {
    setText("");
    setFilter("all");
    setSort("default");
  };
  return (
    <>
      <div className="heading">
        <div>
          <h1>Inventory</h1>
          <p>Find an asset by name, tag, or model.</p>
        </div>
        {printable.length > 0 && (
          <button
            className="button primary"
            onClick={() =>
              setLabel(
                rows.find((a) => a.lab.canPreviewLabels)?.id ?? printable[0].id,
              )
            }
          >
            <Tags />
            Preview labels
          </button>
        )}
      </div>
      <Summary assets={assets} active={filter} select={setFilter} />
      <section className="panel records">
        <header>
          <h2>Equipment records</h2>
          <small>{labs.length > 1 ? "Both laboratories" : labs[0].name}</small>
        </header>
        <div className="controls">
          <label className="search">
            <Search />
            <input
              ref={search}
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search names, tags, or models"
              aria-label="Search equipment"
              aria-invalid={invalid}
              aria-describedby={invalid ? "validation" : undefined}
            />
            {!text && <kbd>/</kbd>}
          </label>
          <label className="select">
            <SlidersHorizontal />
            <select
              value={filter}
              aria-label="Filter by condition"
              onChange={(e) => setFilter(e.target.value as Filter)}
            >
              {filters.map((key) => (
                <option key={key} value={key}>
                  {key === "all" ? "All statuses" : states[key].title}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <label className="select">
            <select
              value={sort}
              aria-label="Sort by"
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="default">Default order</option>
              <option value="name">Name A–Z</option>
              <option value="tag">Asset ID</option>
            </select>
            <ChevronDown />
          </label>
        </div>
        {invalid ? (
          <p className="validation" id="validation" role="alert">
            Use 80 characters or fewer.
          </p>
        ) : rows.length ? (
          <EquipmentList rows={rows} view={(a) => setDetail(a.id)} />
        ) : (
          <div className="state">
            <Box />
            <h2>
              {assets.length
                ? "No matching equipment"
                : "No equipment registered"}
            </h2>
            {assets.length > 0 && (
              <button className="button" onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
        )}
        <footer role="status">
          {invalid
            ? "Check your search"
            : rows.length + " of " + assets.length + " records"}
        </footer>
      </section>

      {selected && (
        <Modal title="Asset details" close={() => setDetail(undefined)}>
          <div className="asset-detail">
            <Picture asset={selected} />
            <h2>{selected.name}</h2>
            <p>
              {selected.model} · {selected.tag}
            </p>
            <Badge condition={selected.condition} />
          </div>
          <dl>
            <div>
              <dt>Laboratory</dt>
              <dd>{selected.lab.name}</dd>
            </div>
            <div>
              <dt>Position</dt>
              <dd>{selected.location}</dd>
            </div>
          </dl>
          {selected.lab.canPreviewLabels && (
            <button
              className="button primary"
              onClick={() => {
                setDetail(undefined);
                setLabel(selected.id);
              }}
            >
              <Tags />
              Preview label
            </button>
          )}
        </Modal>
      )}
      {preview && (
        <Modal title="Preview labels" close={() => setLabel(undefined)}>
          <label className="label-choice">
            Equipment
            <select
              value={preview.id}
              onChange={(e) => setLabel(e.target.value)}
            >
              {printable.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.tag} · {a.name}
                </option>
              ))}
            </select>
          </label>
          <Label asset={preview} session={session} />
        </Modal>
      )}
    </>
  );
}

function Label({ asset, session }: { asset: Equipment; session: Session }) {
  const result = useQuery({
    queryKey: [
      "label",
      session.college.id,
      session.user.id,
      asset.lab.id,
      asset.id,
    ],
    queryFn: ({ signal }) =>
      request<LabelPreview>(`/labs/${asset.lab.id}/labels/${asset.id}`, {
        signal,
      }),
    gcTime: 0,
  });
  if (result.error)
    return <Problem error={result.error} retry={result.refetch} />;
  if (result.isPending) return <Status>Loading label…</Status>;
  const { name, model, tag } = result.data.asset;
  return (
    <div className="label-preview">
      <span>
        <img alt="" src="/slaims.svg" width="22" />
        {session.college.name}
      </span>
      <strong>{tag}</strong>
      <span>
        {name} · {model}
      </span>
    </div>
  );
}

export function Overview({ assets, labs }: Collection) {
  const attention = assets.filter((a) => a.condition !== "working");
  return (
    <>
      <section className="hero">
        <div>
          <h1>Lab overview</h1>
          <p>{labs.map((l) => l.name).join(" and ")}</p>
          <Link
            to="/inventory"
            search={{ lab: labs.length === 1 ? labs[0].id : undefined }}
            className="button primary"
          >
            View inventory <ArrowRight />
          </Link>
        </div>
        <img src="/equipment/bench.svg" alt="" />
      </section>
      <Summary assets={assets} />
      <section className="panel">
        <h2>Needs attention</h2>
        {attention.length ? (
          attention.map((a) => (
            <div className="option" key={a.id}>
              <Picture asset={a} />
              <span>
                {a.name}
                <small>
                  {a.tag} · {a.lab.name}
                </small>
              </span>
              <Badge condition={a.condition} />
            </div>
          ))
        ) : (
          <p>No equipment flagged.</p>
        )}
      </section>
    </>
  );
}
