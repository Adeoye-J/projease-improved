import { Navigate, Link } from "react-router-dom";
import { SignIn, SignUp, useAuth } from "@clerk/react";
import { CalendarDaysIcon, ListChecksIcon, UsersIcon } from "lucide-react";
import Logo from "../components/Logo";
import { FullScreenLoader } from "../components/ui";

const points = [
    { icon: ListChecksIcon, text: "Projects and tasks with owners, priorities and due dates" },
    { icon: CalendarDaysIcon, text: "A calendar and analytics for every project" },
    { icon: UsersIcon, text: "Workspaces for each team, with admin and member roles" },
];

// Sign-in / sign-up: Clerk handles the credentials, this page frames them.
export default function AuthPage({ mode }) {
    const { isLoaded, isSignedIn } = useAuth();

    if (!isLoaded) return <FullScreenLoader label="Loading…" />;
    if (isSignedIn) return <Navigate to="/dashboard" replace />;

    const isSignIn = mode === "sign-in";

    return (
        <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
            {/* Brand panel */}
            <aside className="relative hidden overflow-hidden bg-side p-12 text-white lg:flex lg:flex-col lg:justify-between">
                <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand/40 blur-3xl" aria-hidden="true" />
                <div className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-coral/20 blur-3xl" aria-hidden="true" />
                <Link to="/" className="relative w-fit"><Logo textClassName="text-white" /></Link>

                <div className="relative max-w-md">
                    <h1 className="text-[2.6rem] font-bold leading-[1.08]">Every project, task and deadline in one workspace.</h1>
                    <ul className="mt-10 space-y-5">
                        {points.map(({ icon: Icon, text }) => (
                            <li key={text} className="flex items-start gap-3 text-white/80">
                                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/10"><Icon className="size-4 text-sun" /></span>
                                {text}
                            </li>
                        ))}
                    </ul>
                </div>
                <p className="relative text-sm text-white/50">© {new Date().getFullYear()} Projease</p>
            </aside>

            {/* Form */}
            <main className="flex flex-col items-center justify-center gap-6 bg-canvas px-4 py-10">
                <Link to="/" className="lg:hidden"><Logo /></Link>
                {isSignIn
                    ? <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" />
                    : <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/dashboard" />}
                <Link to="/" className="text-sm text-ink-3 hover:text-ink">← Back to home</Link>
            </main>
        </div>
    );
}
