import { useEffect, useRef, type ReactNode } from "react";
import { LoaderCircle, LockKeyhole, RefreshCw, X } from "lucide-react";
import { ApiError } from "./api";

export function Brand() {
  return (
    <span className="brand">
      <img src="/slaims.svg" width="30" height="30" alt="" /> SLAIMS
    </span>
  );
}

export function Status({ children }: { children: ReactNode }) {
  return (
    <div className="state" role="status">
      <LoaderCircle className="spin" />
      {children}
    </div>
  );
}

export function Problem({ error, retry }: { error: Error; retry: () => void }) {
  const denied = error instanceof ApiError && [401, 403].includes(error.status);
  return (
    <div className="state" role="alert">
      {denied && <LockKeyhole />}
      <h2>{denied ? "Access restricted" : "Unable to load data"}</h2>
      <p>
        {error instanceof ApiError
          ? error.message
          : "Check your connection and try again."}
      </p>
      <button className="button" onClick={retry}>
        <RefreshCw />
        Try again
      </button>
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="modal-body">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
