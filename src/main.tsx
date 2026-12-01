import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import "./index.css";
import { AuthProvider } from "@/lib/auth";
import { Layout } from "@/components/Layout";
import { Home } from "@/pages/Home";
import { Academy, Corso } from "@/pages/Academy";
import { Pagina } from "@/pages/Pagina";
import { Accedi, Iscriviti, NuovaPassword, PasswordDimenticata } from "@/pages/Accedi";
import { AreaLayout } from "@/pages/area/AreaLayout";
import { Profilo } from "@/pages/area/Profilo";
import { Ricerca } from "@/pages/area/Ricerca";
import { Richieste } from "@/pages/area/Richieste";
import { Documenti, MieiCorsi } from "@/pages/area/DocumentiCorsi";
import { AdminPanoramica, AdminRichieste, AdminUtenti } from "@/pages/admin/Utenti";
import { AdminCorsi } from "@/pages/admin/Corsi";
import { AdminContenuti, AdminDocumenti } from "@/pages/admin/Contenuti";

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="come-funziona" element={<Pagina slugFisso="come-funziona" />} />
              <Route path="p/:slug" element={<Pagina />} />
              <Route path="academy" element={<Academy />} />
              <Route path="academy/:slug" element={<Corso />} />
              <Route path="accedi" element={<Accedi />} />
              <Route path="iscriviti" element={<Iscriviti />} />
              <Route path="password-dimenticata" element={<PasswordDimenticata />} />
              <Route path="nuova-password" element={<NuovaPassword />} />
              <Route path="area" element={<AreaLayout />}>
                <Route index element={<Profilo />} />
                <Route path="cerca" element={<Ricerca />} />
                <Route path="richieste" element={<Richieste />} />
                <Route path="corsi" element={<MieiCorsi />} />
                <Route path="documenti" element={<Documenti />} />
              </Route>
              <Route path="admin" element={<AreaLayout soloAdmin />}>
                <Route index element={<AdminPanoramica />} />
                <Route path="utenti" element={<AdminUtenti />} />
                <Route path="richieste" element={<AdminRichieste />} />
                <Route path="corsi" element={<AdminCorsi />} />
                <Route path="documenti" element={<AdminDocumenti />} />
                <Route path="contenuti" element={<AdminContenuti />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
