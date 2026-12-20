import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Link,
} from "@tanstack/react-router";
import { client } from "./api";
import { Workspace } from "./Workspace";
import "./style.css";

const rootRoute = createRootRoute({
  validateSearch: (search): { lab?: string } =>
    search.lab === undefined
      ? {}
      : { lab: typeof search.lab === "string" ? search.lab : "" },
  notFoundComponent: () => (
    <main className="center">
      <h1>Page not found</h1>
      <Link to="/inventory">Back to inventory</Link>
    </main>
  ),
});

const route = <T extends string>(
  path: T,
  page: "Inventory" | "Overview" | "Laboratories" | "Profile",
) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path,
    component: () => <Workspace page={page} />,
  });

const router = createRouter({
  routeTree: rootRoute.addChildren([
    route("/", "Inventory"),
    route("/inventory", "Inventory"),
    route("/overview", "Overview"),
    route("/labs", "Laboratories"),
    route("/profile", "Profile"),
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <RouterProvider router={router} />
  </QueryClientProvider>,
);
