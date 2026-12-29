import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { DataProvider } from "./context/DataContext";
import { AppShell } from "./components/layout/AppShell";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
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
                    <Route path="intercom" element={<Intercom />} />
                    <Route path="voice-demo" element={<VoiceDemo />} />
                    <Route path="data" element={<UploadData />} />
                    <Route path="insights" element={<Insights />} />
                    <Route path="monthly" element={<MonthlyParkers />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="assistant" element={<AIAssistant />} />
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
