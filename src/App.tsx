import { Suspense, lazy, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DataProvider } from "./context/DataContext";
import { AppShell } from "./components/layout/AppShell";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ModuleDisabled } from "./components/ui/ModuleDisabled";
import type { ModuleKey } from "./lib/organization";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import SetNewPassword from "./pages/SetNewPassword";

const Overview = lazy(() => import("./pages/Overview"));
const Intercom = lazy(() => import("./pages/Intercom"));
const Insights = lazy(() => import("./pages/Insights"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const MonthlyParkers = lazy(() => import("./pages/MonthlyParkers"));
const UploadData = lazy(() => import("./pages/UploadData"));
const VoiceDemo = lazy(() => import("./pages/VoiceDemo"));
const Settings = lazy(() => import("./pages/Settings"));
const Invite = lazy(() => import("./pages/Invite"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-400">
      Loading view...
    </div>
  );
}

/** Garde de route bloquant l'acces direct par URL lorsqu'un module est desactive. */
function RequireModule({
  module,
  label,
  children,
}: {
  /** Module requis. Avec une liste, un seul module actif suffit. */
  module: ModuleKey | ModuleKey[];
  label: string;
  children: ReactNode;
}) {
  const { hasModule, profileLoading } = useAuth();
  if (profileLoading) {
    return <PageFallback />;
  }
  if (![module].flat().some(hasModule)) {
    return <ModuleDisabled moduleName={label} />;
  }
  return <>{children}</>;
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
            <BrowserRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/set-new-password" element={<SetNewPassword />} />

                  <Route path="/invite" element={<Invite />} />

                  <Route path="/app" element={<AppShell />}>
                    <Route index element={<Overview />} />
                    <Route
                      path="intercom"
                      element={
                        <RequireModule module="voice_intercom" label="ParkGrid Voice">
                          <Intercom />
                        </RequireModule>
                      }
                    />
                    <Route path="voice-demo" element={<VoiceDemo />} />
                    <Route
                      path="data"
                      element={
                        <RequireModule module={["audit_insights", "monthly_parkers"]} label="Upload data">
                          <UploadData />
                        </RequireModule>
                      }
                    />
                    <Route
                      path="insights"
                      element={
                        <RequireModule module="audit_insights" label="ParkGrid Audit">
                          <Insights />
                        </RequireModule>
                      }
                    />
                    <Route
                      path="monthly"
                      element={
                        <RequireModule module="monthly_parkers" label="ParkGrid Monthly">
                          <MonthlyParkers />
                        </RequireModule>
                      }
                    />
                    <Route path="settings" element={<Settings />} />
                    <Route
                      path="assistant"
                      element={
                        <RequireModule module="ai_assistant" label="ParkGrid Intelligence">
                          <AIAssistant />
                        </RequireModule>
                      }
                    />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
