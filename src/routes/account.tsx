import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "~/lib/api-client";
import type { SessionResponse } from "~/server/api-auth.server";
import { toast, useToast } from "~/components/ui/Toast";
import { cn } from "~/lib/utils";
import AccountPanel from "~/components/AccountPanel";
import { useAuth } from "~/hooks/useAuth";
import { useChart } from "~/components/ChartProvider";
import { clearAllUserLocalData, syncActiveUserScope } from "~/lib/user-storage";

type AccountSession = Partial<SessionResponse> & {
  loggedIn?: boolean;
  plan?: "free" | "premium";
};

interface AccountSubscription {
  planId: string;
  planName: string;
  status: string;
  currentPeriodEnd: string | null;
  wallpapersRemaining: number;
  wallpapersLimit: number;
  readingsRemaining: number;
  readingsLimit: number;
}

export const Route = createFileRoute("/account")({
  component: AccountPage,
});

function AccountPage() {
  const { dismissAll } = useToast();
  const { refresh: refreshAuth, signOutLocally } = useAuth();
  const { clear: clearChart } = useChart();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [bypassCode, setBypassCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean; confirmPassword?: boolean }>({});
  const [showBypassPrompt, setShowBypassPrompt] = useState(false);

  const [deviceId, setDeviceId] = useState("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem("gogaji.deviceId");
    if (stored) {
      setDeviceId(stored);
      return;
    }
    const generated = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `d_${Date.now().toString(36)}`;
    window.localStorage.setItem("gogaji.deviceId", generated);
    setDeviceId(generated);
  }, []);

  useEffect(() => {
    checkSession();
  }, []);

  async function checkSession() {
    setLoading(true);
    try {
      const res = await api.post("/api/auth/session", {});
      const sessionData = await res.json() as AccountSession;
      setSession(sessionData);
      if (sessionData.loggedIn) {
        try {
          const subRes = await fetch("/api/subscription/status", {
            headers: { Accept: "application/json" },
          });
          if (subRes.ok) {
            const subData = (await subRes.json()) as { active?: boolean; subscription?: AccountSubscription | null };
            setSubscription(subData.active && subData.subscription ? subData.subscription : null);
          } else {
            setSubscription(null);
          }
        } catch {
          setSubscription(null);
        }
      } else {
        setSubscription(null);
      }
    } catch {
      setSession({ loggedIn: false, plan: "free", isPremium: false, quota: { used: 0, limit: 0, remaining: 0, authRequired: true } });
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }

  function validateEmail(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function passwordStrength(value: string) {
    let score = 0;
    if (value.length >= 8) score += 1;
    if (value.length >= 12) score += 1;
    if (/[A-Z]/.test(value)) score += 1;
    if (/[0-9]/.test(value)) score += 1;
    if (/[^A-Za-z0-9]/.test(value)) score += 1;
    return score;
  }

  const strengthLabels = ["Too weak", "Weak", "Fair", "Good", "Strong"];
  const strengthColors = ["bg-vermilion-400", "bg-vermilion-400", "bg-amber-400", "bg-emerald-400", "bg-emerald-400"];

  function clearForm() {
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setBypassCode("");
    dismissAll();
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    dismissAll();
    if (!validateEmail(email)) { toast.error("Invalid email", "Enter a valid email address."); return; }
    if (password.length < 8) { toast.error("Weak password", "Password must be at least 8 characters."); return; }
    setLoading(true);
    try {
      const res = await api.post("/api/auth/login", { email, password });
      const result = await res.json() as { ok: boolean; error?: string };
      if (result.ok) {
        clearChart();
        await refreshAuth();
        toast.success("Welcome back", "Signed in successfully.");
        await checkSession();
      } else {
        toast.error("Sign in failed", result.error);
      }
    } catch {
      toast.error("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    dismissAll();
    if (!validateEmail(email)) { toast.error("Invalid email", "Enter a valid email address."); return; }
    if (password.length < 8) { toast.error("Weak password", "Password must be at least 8 characters."); return; }
    if (password !== confirmPassword) { toast.error("Passwords don't match", "Please enter the same password twice."); return; }
    setLoading(true);
    try {
      const res = await api.post("/api/auth/register", { email, password });
      const result = await res.json() as { ok: boolean; error?: string };
      if (result.ok) {
        clearAllUserLocalData();
        clearChart();
        await refreshAuth();
        toast.success("Account created", "Your free account is ready.");
        await checkSession();
      } else {
        toast.error("Registration failed", result.error);
      }
    } catch {
      toast.error("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    dismissAll();
    setLoading(true);
    try {
      await api.post("/api/auth/logout", {});
      clearAllUserLocalData();
      syncActiveUserScope(null);
      clearChart();
      signOutLocally();
      setSession({ loggedIn: false, plan: "free", isPremium: false, quota: { used: 0, limit: 0, remaining: 0, authRequired: true } });
      setSubscription(null);
      toast.success("Signed out", "Your local data has been cleared from this device.");
    } catch {
      toast.error("Error", "Could not sign out. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleActivatePremium() {
    dismissAll();
    if (!bypassCode.trim()) { toast.error("Missing code", "Enter the activation code."); return; }
    setLoading(true);
    try {
      const res = await api.post("/api/auth/premium", { code: bypassCode.trim() });
      const result = await res.json() as { ok: boolean; error?: string };
      if (result.ok) {
        toast.success("Premium activated", "Welcome to the premium tier!");
        setShowBypassPrompt(false);
        setBypassCode("");
        await checkSession();
      } else {
        toast.error("Activation failed", result.error);
      }
    } catch {
      toast.error("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (loading && !session) {
    return (
      <div className="min-h-[60vh] text-neutral-100 flex items-center justify-center">
        <div className="animate-pulse text-amber-400">Loading…</div>
      </div>
    );
  }

  const isSignedIn = session?.loggedIn;

  return (
    <div className="min-h-[60vh] text-neutral-100 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors"
        >
          ← Back to generator
        </Link>
        <div className="rounded-3xl border border-amber-500/25 bg-neutral-900/70 backdrop-blur p-8">
          {isSignedIn ? (
            <div className="space-y-6">
              <h1 className="text-2xl font-bold text-center text-neutral-100">Account</h1>

              <div className="space-y-2 text-center">
                <p className="text-neutral-300">Signed in as</p>
                <p className="text-lg font-mono text-amber-400 break-all">{session?.email}</p>
              </div>

              <div className="flex items-center justify-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium ${
                    session?.isPremium || subscription
                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      : "bg-neutral-700 text-neutral-400 border border-neutral-600"
                  }`}
                >
                  {subscription ? subscription.planName : session?.isPremium ? "Premium" : "Free"}
                </span>
              </div>

              <div className="border-t border-neutral-800 pt-6 space-y-4">
                {subscription ? (
                  <>
                    <div className="text-center text-sm text-neutral-500">
                      AI Wallpapers left:{" "}
                      <span className="text-neutral-300 font-mono">{subscription.wallpapersRemaining}</span> /{" "}
                      <span className="text-neutral-300 font-mono">{subscription.wallpapersLimit}</span>
                    </div>
                    <div className="text-center text-sm text-neutral-500">
                      AI Readings left:{" "}
                      <span className="text-neutral-300 font-mono">{subscription.readingsRemaining}</span> /{" "}
                      <span className="text-neutral-300 font-mono">{subscription.readingsLimit}</span>
                    </div>
                    <div className="text-center text-sm text-neutral-500">
                      Current period ends:{" "}
                      <span className="text-neutral-300 font-mono">
                        {subscription.currentPeriodEnd
                          ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-center text-sm text-neutral-500">
                      Quota: <span className="text-neutral-300 font-mono">{session?.quota?.used}</span> /{" "}
                      <span className="text-neutral-300 font-mono">{session?.quota?.limit}</span> used
                    </div>
                    <div className="text-center text-sm text-neutral-500">
                      Resets:{" "}
                      <span className="text-neutral-300 font-mono">
                        {"—"}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="border-t border-neutral-800 pt-6 space-y-3">
                <Link
                  to="/pricing"
                  className="block w-full text-center px-4 py-3 rounded-2xl border border-amber-500/40 bg-amber-500/15 text-amber-300 font-medium hover:bg-amber-500/25 transition-colors"
                >
                  {subscription ? "Manage plan / Upgrade" : "View plans & subscriptions"}
                </Link>
                {!session?.isPremium && !subscription && (
                  <button
                    type="button"
                    onClick={() => setShowBypassPrompt(true)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-neutral-700 bg-neutral-800/60 text-neutral-300 text-sm font-medium hover:bg-neutral-800 transition-colors"
                  >
                    Have an activation code?
                  </button>
                )}
              </div>

              <AccountPanel deviceId={deviceId} />

              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="w-full px-4 py-3 rounded-2xl border border-neutral-700 bg-neutral-800 text-neutral-300 font-medium hover:bg-neutral-700 transition-colors disabled:opacity-50"
              >
                {loading ? "Signing out…" : "Sign out"}
              </button>

              {showBypassPrompt && (
                <div className="border-t border-neutral-800 pt-6 space-y-4 animate-fade-in">
                  <h2 className="text-lg font-semibold text-center">Enter activation code</h2>
                  <input
                    type="text"
                    value={bypassCode}
                    onChange={(e) => setBypassCode(e.target.value)}
                    placeholder="Premium bypass code"
                    className="w-full px-4 py-3 rounded-2xl border border-neutral-700 bg-neutral-800 text-neutral-100 placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowBypassPrompt(false);
                        setBypassCode("");
                        dismissAll();
                      }}
                      className="flex-1 px-4 py-3 rounded-2xl border border-neutral-700 bg-neutral-800 text-neutral-300 font-medium hover:bg-neutral-700 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleActivatePremium}
                      disabled={loading}
                      className="flex-1 px-4 py-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400 font-medium hover:bg-amber-500/20 transition-colors disabled:opacity-50"
                    >
                      {loading ? "Activating…" : "Activate"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-1.5 text-center">
                <p className="text-[11px] font-medium uppercase tracking-widest text-gold">
                  100% Free Account · No card required
                </p>
                <h1 className="display text-3xl font-medium text-bone">
                  {mode === "signin" ? "Sign in" : "Create free account"}
                </h1>
                <p className="text-xs text-mute">
                  Save your charts privately per account. Other users on this device never see your data.
                </p>
              </div>

              <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-neutral-300 mb-1">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailError(null); }}
                    onBlur={() => {
                      setTouched((t) => ({ ...t, email: true }));
                      if (!validateEmail(email)) setEmailError("Enter a valid email address.");
                    }}
                    autoComplete={mode === "signin" ? "email" : "email"}
                    className={cn(
                      "w-full px-4 py-3 rounded-2xl bg-neutral-800 text-neutral-100 placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold focus:ring-1 focus:ring-amber-500/50",
                      emailError && touched.email ? "border-vermilion-400 focus:border-vermilion-400" : "border-neutral-700 focus:border-amber-500/50",
                    )}
                    required
                    disabled={loading}
                  />
                  {touched.email && emailError && (
                    <p role="alert" className="mt-1 text-xs text-vermilion-300">{emailError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-neutral-300 mb-1">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setPasswordError(null); }}
                    onBlur={() => {
                      setTouched((t) => ({ ...t, password: true }));
                      if (mode === "signup" && password.length < 8) setPasswordError("Password must be at least 8 characters.");
                    }}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    className={cn(
                      "w-full px-4 py-3 rounded-2xl bg-neutral-800 text-neutral-100 placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold focus:ring-1 focus:ring-amber-500/50",
                      passwordError && touched.password ? "border-vermilion-400 focus:border-vermilion-400" : "border-neutral-700 focus:border-amber-500/50",
                    )}
                    required
                    disabled={loading}
                    minLength={8}
                  />
                  {mode === "signup" && (
                    <div className="mt-2">
                      <div className="flex justify-between text-[10px] mb-1">
                        <span className="text-neutral-500">Strength</span>
                        <span className={cn("text-xs font-medium", password ? strengthColors[Math.min(passwordStrength(password), 4)] : "text-neutral-500")}>
                          {password ? strengthLabels[Math.min(passwordStrength(password), 4)] : ""}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-neutral-700 overflow-hidden">
                        <div className={cn("h-full transition-all duration-300", password ? strengthColors[Math.min(passwordStrength(password), 4)] : "bg-neutral-800", "w-0")} style={{ width: `${Math.min(passwordStrength(password) * 20, 100)}%` }} />
                      </div>
                    </div>
                  )}
                  {touched.password && passwordError && (
                    <p role="alert" className="mt-1 text-xs text-vermilion-300">{passwordError}</p>
                  )}
                </div>

                {mode === "signup" && (
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-neutral-300 mb-1">
                      Confirm password
                    </label>
                    <input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); setConfirmPasswordError(null); }}
                      onBlur={() => {
                        setTouched((t) => ({ ...t, confirmPassword: true }));
                        if (mode === "signup" && password !== confirmPassword) setConfirmPasswordError("Passwords don't match.");
                      }}
                      autoComplete="new-password"
                      className={cn(
                        "w-full px-4 py-3 rounded-2xl bg-neutral-800 text-neutral-100 placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold focus:ring-1 focus:ring-amber-500/50",
                        confirmPasswordError && touched.confirmPassword ? "border-vermilion-400 focus:border-vermilion-400" : "border-neutral-700 focus:border-amber-500/50",
                      )}
                      required
                      disabled={loading}
                    />
                    {touched.confirmPassword && confirmPasswordError && (
                      <p role="alert" className="mt-1 text-xs text-vermilion-300">{confirmPasswordError}</p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400 font-medium hover:bg-amber-500/20 transition-colors disabled:opacity-50"
                >
                  {loading ? (mode === "signin" ? "Signing in…" : "Creating account…") : (mode === "signin" ? "Sign in" : "Create account")}
                </button>
              </form>

              <p className="text-center text-sm text-neutral-500">
                {mode === "signin" ? (
                  <>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signup");
                        clearForm();
                      }}
                      className="text-amber-400 hover:text-amber-300 font-medium underline underline-offset-2"
                    >
                      Create account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        clearForm();
                      }}
                      className="text-amber-400 hover:text-amber-300 font-medium underline underline-offset-2"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fade-in 150ms ease-out; }
      `}</style>
    </div>
  );
}