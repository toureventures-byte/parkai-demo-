import { Suspense, lazy, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DataProvider, useData } from "./context/DataContext";
import { AppShell } from "./components/layout/AppShell";
import { useFacility } from "./components/layout/facilityContext";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import SetNewPassword from "./pages/SetNewPassword";

const Intercom = lazy(() => import("./pages/Intercom"));
const Insights = lazy(() => import("./pages/Insights"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const MonthlyParkers = lazy(() => import("./pages/MonthlyParkers"));
const UploadData = lazy(() => import("./pages/UploadData"));
const VoiceDemo = lazy(() => import("./pages/VoiceDemo"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-400">
      Loading view...
    </div>
  );
}

/** Apres un lien de reinitialisation, demande le nouveau mot de passe avant le reste. */
function RecoveryGate({ children }: { children: ReactNode }) {
  const { recovering } = useAuth();
  return recovering ? <SetNewPassword /> : <>{children}</>;
}

/** Redirige /app vers Voice AI si session Django avec proprietes actives, sinon Insights ou Upload. */
function HomeRedirect() {
  const { mode } = useAuth();
  const { reports } = useData();
  const { facilities, facilitiesLoading } = useFacility();
  const { search } = useLocation();

  if (mode === "django" && facilitiesLoading) {
    return <PageFallback />;
  }

  if (mode === "django" && facilities.some((f) => f.is_active)) {
    return <Navigate to={`/app/intercom${search}`} replace />;
  }

  return <Navigate to={reports.length ? "/app/insights" : "/app/data"} replace />;
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <RecoveryGate>
            <BrowserRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/set-new-password" element={<SetNewPassword />} />

                  <Route path="/app" element={<AppShell />}>
                    <Route index element={<HomeRedirect />} />
                    <Route path="intercom" element={<Intercom />} />
                    <Route path="voice-demo" element={<VoiceDemo />} />
                    <Route path="data" element={<UploadData />} />
                    <Route path="insights" element={<Insights />} />
                    <Route path="monthly" element={<MonthlyParkers />} />
                    <Route path="assistant" element={<AIAssistant />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </RecoveryGate>
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
