import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Toaster } from "react-hot-toast";
import Layout from "./pages/Layout";
import Logo from "./components/Logo";
import { FullScreenLoader } from "./components/ui";

// Each page is its own chunk: visitors to the landing page don't download the app (or the charting
// library), and the app doesn't download the landing page.
const Landing = lazy(() => import("./pages/Landing"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Projects = lazy(() => import("./pages/Projects"));
const Team = lazy(() => import("./pages/Team"));
const ProjectDetails = lazy(() => import("./pages/ProjectDetails"));
const TaskDetails = lazy(() => import("./pages/TaskDetails"));
const Billing = lazy(() => import("./pages/Billing"));

// Keeps <html class="dark"> and localStorage in step with the theme in the store
const useThemeSync = () => {
    const theme = useSelector((state) => state.theme.theme);
    useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        try { localStorage.setItem("theme", theme); } catch { /* storage unavailable */ }
    }, [theme]);
};

const NotFound = () => (
    <div className="grid min-h-screen place-items-center bg-canvas p-6 text-center">
        <div>
            <Logo className="mb-8" />
            <p className="font-display text-7xl font-bold text-brand">404</p>
            <h1 className="mt-3 text-2xl font-bold">This page doesn't exist</h1>
            <p className="mt-2 text-ink-3">The link may be broken or the page may have moved.</p>
            <Link to="/" className="btn btn-primary mt-6">Back to Projease</Link>
        </div>
    </div>
);

const App = () => {
    useThemeSync();

    return (
        <>
            <Toaster
                position="top-center"
                toastOptions={{
                    className: "!bg-surface !text-ink !border !border-line !shadow-lg !rounded-xl !text-sm",
                    success: { iconTheme: { primary: "#12b8a6", secondary: "#fff" } },
                    error: { iconTheme: { primary: "#ff6b4a", secondary: "#fff" } },
                }}
            />
            <Suspense fallback={<FullScreenLoader label="Loading…" />}>
            <Routes>
                {/* Public */}
                <Route path="/" element={<Landing />} />
                <Route path="/sign-in/*" element={<AuthPage mode="sign-in" />} />
                <Route path="/sign-up/*" element={<AuthPage mode="sign-up" />} />

                {/* Signed-in app */}
                <Route element={<Layout />}>
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="team" element={<Team />} />
                    <Route path="projects" element={<Projects />} />
                    <Route path="projectsDetail" element={<ProjectDetails />} />
                    <Route path="taskDetails" element={<TaskDetails />} />
                    <Route path="billing" element={<Billing />} />
                </Route>

                <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
        </>
    );
};

export default App;
