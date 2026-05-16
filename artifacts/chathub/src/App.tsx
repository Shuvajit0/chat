import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import {
  ConfirmProvider,
  PreferenceProvider,
  SessionsProvider,
  SettingsProvider,
} from "@/context";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import ChatLayout from "@/app/chat/layout";
import ChatSessionPage from "@/app/chat/[sessionId]/page";
import HomePage from "@/app/page";
import { useAuth } from "@workspace/replit-auth-web";
import { useState } from "react";

const queryClient = new QueryClient();

function Router() {
  return (
    <SessionsProvider>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/chat/:sessionId">
          <ChatLayout>
            <ChatSessionPage />
          </ChatLayout>
        </Route>
        <Route component={NotFound} />
      </Switch>
    </SessionsProvider>
  );
}

type AuthMode = "signin" | "signup" | "magic";

function LoginForm() {
  const { signInWithPassword, signUpWithPassword, signInWithOtp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<AuthMode>("signin");
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (m: AuthMode) => { setMode(m); setError(null); setEmailSent(false); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (mode === "signin") {
      const { error: err } = await signInWithPassword(email, password);
      if (err) setError(err);
    } else if (mode === "signup") {
      const { error: err, needsConfirmation } = await signUpWithPassword(email, password);
      if (err) setError(err);
      else if (needsConfirmation) setEmailSent(true);
    } else {
      const { error: err } = await signInWithOtp(email);
      if (err) setError(err);
      else setEmailSent(true);
    }

    setIsSubmitting(false);
  };

  if (emailSent) {
    const isSignup = mode === "signup";
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 px-4">
        <div className="w-full max-w-sm text-center space-y-2">
          <h1 className="text-2xl font-semibold">Check your email</h1>
          <p className="text-muted-foreground text-sm">
            {isSignup
              ? <>We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account.</>
              : <>We sent a magic link to <strong>{email}</strong>. Click it to sign in.</>}
          </p>
          <button
            onClick={() => { setEmailSent(false); setEmail(""); setPassword(""); }}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  const isPasswordMode = mode === "signin" || mode === "signup";

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6 px-4">
      <div className="w-full max-w-sm space-y-1 text-center">
        <h1 className="text-2xl font-semibold">Welcome to ChatHub</h1>
        <p className="text-muted-foreground text-sm">
          {mode === "signup"
            ? "Create an account to get started."
            : "Sign in to access your chat history across all your devices."}
        </p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <div className="flex rounded-lg border p-1 text-sm">
          <button
            onClick={() => switchMode("signin")}
            className={`flex-1 rounded-md py-1.5 transition-colors ${
              mode === "signin"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign in
          </button>
          <button
            onClick={() => switchMode("signup")}
            className={`flex-1 rounded-md py-1.5 transition-colors ${
              mode === "signup"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign up
          </button>
          <button
            onClick={() => switchMode("magic")}
            className={`flex-1 rounded-md py-1.5 transition-colors ${
              mode === "magic"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Magic link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {isPasswordMode && (
            <div className="space-y-1">
              <label className="text-sm font-medium" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={mode === "signup" ? 6 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              />
              {mode === "signup" && (
                <p className="text-xs text-muted-foreground">Minimum 6 characters.</p>
              )}
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting
              ? "Please wait…"
              : mode === "signin"
              ? "Sign in"
              : mode === "signup"
              ? "Create account"
              : "Send magic link"}
          </button>
        </form>

        {mode === "signin" && (
          <p className="text-center text-xs text-muted-foreground">
            No account?{" "}
            <button
              onClick={() => switchMode("signup")}
              className="text-primary underline-offset-4 hover:underline"
            >
              Sign up
            </button>
            {" "}or use a{" "}
            <button
              onClick={() => switchMode("magic")}
              className="text-primary underline-offset-4 hover:underline"
            >
              magic link
            </button>
            .
          </p>
        )}
        {mode === "signup" && (
          <p className="text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <button
              onClick={() => switchMode("signin")}
              className="text-primary underline-offset-4 hover:underline"
            >
              Sign in
            </button>
            .
          </p>
        )}
      </div>
    </div>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-muted-foreground text-sm">Loading…</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginForm />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <TooltipProvider>
          <ConfirmProvider>
            <PreferenceProvider>
              <SettingsProvider>
                <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                  <AuthGate>
                    <Router />
                  </AuthGate>
                </WouterRouter>
                <Toaster />
              </SettingsProvider>
            </PreferenceProvider>
          </ConfirmProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
