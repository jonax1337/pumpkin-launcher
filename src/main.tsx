// Zuerst: Das Aussehen des Kits liegt vor dem CSS der Seiten, die es im Einzelfall überschreiben.
import "./index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { TipProvider } from "@/ui";
import { LanguageProvider } from "@/i18n";
import { Layout } from "@/app/Layout";
import { queryClient } from "@/lib/queryClient";
import { discoverUrl, settingsUrl } from "@/lib/routes";
import { PageError, RootError } from "@/pages/PageError";

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    ErrorBoundary: RootError,
    HydrateFallback: () => null,
    children: [{ ErrorBoundary: PageError, children: [
      { index: true, lazy: async () => ({ Component: (await import("@/pages/Home")).HomePage }) },
      { path: "instances", lazy: async () => ({ Component: (await import("@/pages/Instances")).InstancesPage }) },
      { path: "instances/new", lazy: async () => ({ Component: (await import("@/pages/NewInstance")).NewInstancePage }) },
      { path: "instances/:id", lazy: async () => ({ Component: (await import("@/pages/InstanceDetail")).InstanceDetailPage }) },
      { path: "discover", lazy: async () => ({ Component: (await import("@/pages/Discover")).DiscoverPage }) },
      { path: "settings", lazy: async () => ({ Component: (await import("@/pages/Settings")).SettingsPage }) },
      { path: "skins", lazy: async () => ({ Component: (await import("@/pages/Skins")).SkinsPage }) },
      { path: "announcements", lazy: async () => ({ Component: (await import("@/pages/Announcements")).AnnouncementsPage }) },
      // Alte Adressen aus früheren Versionen
      { path: "mods", element: <Navigate to={discoverUrl({ tab: "mod" })} replace /> },
      { path: "modpacks", element: <Navigate to={discoverUrl()} replace /> },
      { path: "account", element: <Navigate to={settingsUrl("accounts")} replace /> },
      { path: "*", lazy: async () => ({ Component: (await import("@/pages/NotFound")).NotFoundPage }) },
    ] }],
  },
]);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TipProvider delayDuration={450}>
          <RouterProvider router={router} />
        </TipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
