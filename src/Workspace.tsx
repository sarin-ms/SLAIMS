import { useEffect, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Box,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  House,
  LockKeyhole,
  LogOut,
  UsersRound,
} from "lucide-react";
import type { Lab, Persona, Session } from "../shared/contracts";
import {
  client,
  localDemo,
  openDemo,
  readSession,
  request,
  useInventory,
} from "./api";
import { Brand, Modal, Problem, Status } from "./ui";
import { Inventory, Overview } from "./Inventory";

const pages = [
  { page: "Overview", to: "/overview", Icon: House },
  { page: "Inventory", to: "/inventory", Icon: Box },
  { page: "Laboratories", to: "/labs", Icon: Building2 },
  { page: "Profile", to: "/profile", Icon: CircleUserRound },
] as const;
type Page = (typeof pages)[number]["page"];
const personas = {
  stores: "Store keeper",
  faculty: "Faculty",
  labLead: "Lab in-charge",
} satisfies Record<Persona, string>;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

export function Workspace({ page }: { page: Page }) {
  const navigate = useNavigate();
  const { lab } = useSearch({ strict: false });
  const [picker, setPicker] = useState<"labs" | "role" | null>(null);
  const session = useQuery({
    queryKey: ["session"],
    queryFn: readSession,
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: async (persona: Persona | null) => {
      if (!localDemo) throw new Error("Sign-in unavailable.");
      await client.cancelQueries();
      if (persona) return openDemo(persona);
      await request("/demo/session", { method: "DELETE" });
      return null;
    },
    onSuccess: async (data) => {
      sessionStorage.setItem("demo-started", "yes");
      client.removeQueries({
        predicate: (query) => query.queryKey[0] !== "session",
      });
      client.setQueryData(["session"], data);
      setPicker(null);
      await navigate({ to: "/inventory", search: {}, replace: true });
      localStorage.setItem("session-change", String(Date.now()));
    },
  });
  useEffect(() => {
    document.title = page + " · SLAIMS";
    const sync = (event: StorageEvent) => {
      if (event.key !== "session-change") return;
      sessionStorage.setItem("demo-started", "yes");
      window.location.reload();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [page]);

  if (session.isPending || change.isPending)
    return (
      <main className="center">
        <Brand />
        <Status>Loading workspace…</Status>
      </main>
    );
  if (session.error || change.error)
    return (
      <main className="center">
        <Brand />
        <Problem
          error={(session.error ?? change.error)!}
          retry={() => {
            change.reset();
            void session.refetch();
          }}
        />
      </main>
    );
  const user = session.data;
  if (!user) return <SignedOut choose={change.mutate} />;

  const all = user.labs;
  const selected = lab === undefined ? all : all.filter((l) => l.id === lab);
  const scope =
    selected.length === 1
      ? selected[0].name
      : selected.length
        ? "All laboratories"
        : "Select laboratory";
  const role = personas[user.persona];
  const switchLab = (id?: string) => {
    setPicker(null);
    void navigate({
      to: page === "Overview" ? "/overview" : "/inventory",
      search: { lab: id },
    });
  };
  const labSwitch = (
    <button
      className="lab-switch"
      onClick={() => setPicker("labs")}
      aria-label={"Switch laboratory, " + scope}
    >
      <span className="tile">
        <Building2 />
      </span>
      <span>
        {scope}
        <small>
          {selected.length === 1 ? selected[0].department : user.college.name}
        </small>
      </span>
      <ChevronDown />
    </button>
  );
  return (
    <div className="shell">
      <aside>
        <Brand />
        {labSwitch}
        <div className="section-title">Workspace</div>
        <nav aria-label="Workspace">
          {pages.map(({ page: name, to, Icon }) => (
            <Link
              key={to}
              to={to}
              search={{ lab }}
              className={page === name ? "active" : ""}
              aria-current={page === name ? "page" : undefined}
            >
              <Icon />
              <span>{name}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {localDemo && (
            <div className="pilot">
              <i />
              Local demo · Synthetic data
            </div>
          )}
          <Link to="/profile" search={{ lab }} className="identity">
            <span className="avatar">{initials(user.user.name)}</span>
            <span>
              {user.user.name}
              <small>{role}</small>
            </span>
            <ChevronRight />
          </Link>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <div className="crumb">
            Workspace <ChevronRight />
            <strong>{page}</strong>
          </div>
          <Brand />
          {localDemo && (
            <button
              className="demo-switch"
              onClick={() => setPicker("role")}
              aria-label={"Switch demo role, " + role}
            >
              <UsersRound />
              <span>Local demo</span>
              <b>{role}</b>
              <ChevronDown />
            </button>
          )}
        </header>
        <main>
          <div className="mobile-switch">{labSwitch}</div>
          {page === "Profile" ? (
            <section className="profile">
              <h1>My profile</h1>
              <div className="panel">
                <div className="identity">
                  <span className="avatar">{initials(user.user.name)}</span>
                  <span>
                    {user.user.name}
                    <small>
                      {role} · {user.college.name}
                    </small>
                  </span>
                </div>
                <h2>Lab access</h2>
                {all.map((l) => (
                  <p key={l.id}>
                    {l.name} ·{" "}
                    {l.canPreviewLabels
                      ? "View inventory and preview labels"
                      : "View inventory"}
                  </p>
                ))}
                {localDemo && (
                  <button
                    className="button"
                    onClick={() => change.mutate(null)}
                  >
                    <LogOut />
                    Sign out of demo
                  </button>
                )}
              </div>
            </section>
          ) : page === "Laboratories" ? (
            <Laboratories session={user} open={switchLab} />
          ) : !selected.length ? (
            <div className="panel state" role="alert">
              <LockKeyhole />
              <h1>Access restricted</h1>
              <p>Choose a laboratory assigned to your account.</p>
              <button className="button" onClick={() => switchLab()}>
                View my inventory
              </button>
            </div>
          ) : (
            <Records
              key={user.user.id + ":" + lab}
              session={user}
              labs={selected}
              page={page}
            />
          )}
        </main>
      </div>
      {picker === "role" && localDemo && (
        <Modal title="Switch demo role" close={() => setPicker(null)}>
          <p>Local demo · Synthetic accounts</p>
          {Object.entries(personas).map(([id, label]) => (
            <button
              key={id}
              className="option"
              onClick={() => change.mutate(id as Persona)}
            >
              <UsersRound />
              {label}
              {user.persona === id && <Check />}
            </button>
          ))}
        </Modal>
      )}
      {picker === "labs" && (
        <Modal title="Switch laboratory" close={() => setPicker(null)}>
          {all.length > 1 && (
            <button className="option" onClick={() => switchLab()}>
              <Building2 />
              All laboratories{lab === undefined && <Check />}
            </button>
          )}
          {all.map((l) => (
            <button
              key={l.id}
              className="option"
              onClick={() => switchLab(l.id)}
            >
              <Building2 />
              <span>
                {l.name}
                <small>{l.department}</small>
              </span>
              {selected.length === 1 && selected[0].id === l.id && <Check />}
            </button>
          ))}
          {all.length === 1 && (
            <p>Your account is assigned to one laboratory.</p>
          )}
        </Modal>
      )}
    </div>
  );
}

function SignedOut({ choose }: { choose: (persona: Persona) => void }) {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => request<{ demo: boolean }>("/health"),
    enabled: localDemo,
  });
  return (
    <main className="center">
      <Brand />
      {localDemo && health.isLoading ? (
        <Status>Checking access…</Status>
      ) : localDemo && health.data?.demo ? (
        <div className="panel">
          <h1>Local demo</h1>
          <p>Choose a synthetic account to continue.</p>
          {Object.entries(personas).map(([id, label]) => (
            <button
              key={id}
              className="option"
              onClick={() => choose(id as Persona)}
            >
              <UsersRound />
              {label}
            </button>
          ))}
        </div>
      ) : (
        <div className="state">
          <LockKeyhole />
          <h1>Sign-in unavailable</h1>
          <p>Institutional sign-in has not been configured.</p>
        </div>
      )}
    </main>
  );
}

function Laboratories({
  session,
  open,
}: {
  session: Session;
  open: (id: string) => void;
}) {
  return (
    <>
      <h1>Laboratories</h1>
      <p>Assigned laboratories at {session.college.name}</p>
      <section className="panel">
        {session.labs.map((l) => (
          <button className="option" key={l.id} onClick={() => open(l.id)}>
            <span className="tile">
              <Building2 />
            </span>
            <span>
              {l.name}
              <small>{l.department}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </section>
    </>
  );
}

function Records({
  session,
  labs,
  page,
}: {
  session: Session;
  labs: Lab[];
  page: Page;
}) {
  const records = useInventory(session, labs);
  if (records.error)
    return <Problem error={records.error} retry={records.retry} />;
  if (records.pending) return <Status>Loading equipment…</Status>;
  if (page === "Overview")
    return <Overview assets={records.assets} labs={labs} />;
  return <Inventory assets={records.assets} session={session} labs={labs} />;
}
