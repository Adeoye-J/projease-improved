import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { CheckIcon, CreditCardIcon, InfoIcon } from "lucide-react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { useStableGetToken } from "../lib/hooks";
import { formatDate } from "../lib/dates";
import { annualSaving, formatBytes, formatMoney } from "../lib/format";
import { Badge, EmptyState, PageHeader, ProgressBar, Skeleton, cx } from "../components/ui";

const GB = 1024 ** 3;

const Meter = ({ label, used, limit, format = (n) => n }) => (
    <div>
        <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-medium text-ink-2">{label}</span>
            <span className="font-semibold">{format(used)}{limit === null ? <span className="font-normal text-ink-3"> · unlimited</span> : <span className="font-normal text-ink-3"> of {format(limit)}</span>}</span>
        </div>
        <ProgressBar value={limit === null ? 0 : limit === 0 ? 100 : (used / limit) * 100} tone={limit !== null && used >= limit ? "coral" : "iris"} />
    </div>
);

const Segmented = ({ label, value, onChange, options }) => (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
        {options.map((o) => (
            <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
                className={cx("rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors", value === o.value ? "bg-surface text-ink shadow-sm" : "text-ink-3 hover:text-ink")}>{o.label}</button>
        ))}
    </div>
);

const limitText = (n, noun) => (n === null ? `Unlimited ${noun}` : `Up to ${n} ${noun}`);

export default function Billing() {
    const getToken = useStableGetToken();
    const workspace = useSelector((s) => s.workspace.currentWorkspace);
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [interval, setInterval] = useState("MONTHLY");
    const [currency, setCurrency] = useState(null);
    const handledReturn = useRef(null);

    const load = useCallback(async () => {
        if (!workspace) return;
        setError("");
        try {
            const res = await api.get(`/api/billing/${workspace.id}`, await authHeaders(getToken));
            setData(res.data);
            setCurrency((c) => c ?? res.data.defaultCurrency);
        } catch (e) {
            setError(errorMessage(e));
        }
    }, [workspace, getToken]);

    useEffect(() => { setData(null); load(); }, [load]);

    // Coming back from Flutterwave (?status=…&tx_ref=…): confirm the payment right now instead of waiting for the webhook
    useEffect(() => {
        const txRef = searchParams.get("tx_ref");
        if (!txRef || !workspace || handledReturn.current === txRef) return;
        handledReturn.current = txRef;
        const status = searchParams.get("status");
        setSearchParams({}, { replace: true });
        if (status === "cancelled") { toast("Payment cancelled. You weren't charged."); return; }
        (async () => {
            try {
                const res = await api.post(`/api/billing/${workspace.id}/verify`, { txRef }, await authHeaders(getToken));
                if (res.data.status === "SUCCESSFUL") toast.success("Payment received. Pro is active.");
                else if (res.data.status === "PENDING") toast("Your payment is still processing. Pro switches on automatically once it clears.", { duration: 7000 });
                else toast.error("The payment didn't go through. You weren't charged for Pro.");
            } catch (e) {
                toast.error(errorMessage(e));
            }
            load();
        })();
    }, [searchParams, setSearchParams, workspace, getToken, load]);

    const pay = async () => {
        setBusy(true);
        try {
            const res = await api.post(`/api/billing/${workspace.id}/checkout`, { interval, currency }, await authHeaders(getToken));
            window.location.assign(res.data.url);
        } catch (e) {
            toast.error(errorMessage(e));
            setBusy(false);
        }
    };

    if (error && !data) return <div className="card"><EmptyState icon={CreditCardIcon} tone="coral" title="Couldn't load billing" description={error} action={<button onClick={load} className="btn btn-secondary">Try again</button>} /></div>;
    if (!data || !currency) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

    const isPro = data.plan === "PRO";
    const proPlan = data.plans.find((p) => p.key === "PRO");
    const price = proPlan.prices[interval][currency];
    const saving = annualSaving(proPlan.prices, currency);
    const storageLimit = data.limits.attachments ? data.limits.storageBytes : 0;

    return (
        <div className="space-y-6">
            <PageHeader title="Billing" description={`Plan and usage for ${workspace.name}.`} />

            {!data.enabled && (
                <div className="card flex items-start gap-3 border-sky/40 bg-sky/10 p-4 text-sm">
                    <InfoIcon className="mt-0.5 size-5 shrink-0 text-sky-ink" />
                    <p className="text-ink-2"><span className="font-semibold text-ink">Plan limits are turned off</span> for this installation, so every workspace is unlimited. The plans below show what would apply if billing were enabled.</p>
                </div>
            )}

            <section className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-medium text-ink-3">Current plan</p>
                        <div className="mt-1 flex items-center gap-3">
                            <h2 className="text-2xl font-bold">{data.planName}</h2>
                            {data.status && <Badge tone={data.status === "ACTIVE" || data.status === "TRIALING" ? "mint" : "coral"} dot>{data.status.replace("_", " ").toLowerCase()}</Badge>}
                        </div>
                        {data.currentPeriodEnd && isPro && <p className="mt-1 text-sm text-ink-3">Active until {formatDate(data.currentPeriodEnd)}. Pro does not renew by itself; extend it below when you're ready.</p>}
                    </div>
                </div>
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <Meter label="Projects" used={data.usage.projects} limit={data.limits.maxProjects} />
                    {data.limits.attachments
                        ? <Meter label="File storage" used={data.usage.storageBytes} limit={storageLimit} format={formatBytes} />
                        : <div className="text-sm text-ink-2"><p className="mb-1 font-medium">File storage</p><p className="font-semibold">Not on this plan</p></div>}
                    <div className="text-sm text-ink-2"><p className="mb-1 font-medium">Members per project</p><p className="font-semibold">{data.limits.maxMembersPerProject === null ? "Unlimited" : `Up to ${data.limits.maxMembersPerProject}`}</p></div>
                    {data.limits.attachments && <div className="text-sm text-ink-2"><p className="mb-1 font-medium">Largest file</p><p className="font-semibold">{formatBytes(data.limits.maxFileBytes)}</p></div>}
                </div>
            </section>

            {data.enabled && data.canManage && (
                <div className="flex flex-wrap items-center gap-3">
                    <Segmented label="Billing period" value={interval} onChange={setInterval} options={Object.entries(data.intervals).map(([value, v]) => ({ value, label: v.label }))} />
                    <Segmented label="Currency" value={currency} onChange={setCurrency} options={data.currencies.map((c) => ({ value: c, label: c === "NGN" ? "₦ Naira" : "$ USD" }))} />
                </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
                {data.plans.map((plan) => {
                    const current = plan.key === data.plan;
                    return (
                        <section key={plan.key} className={cx("card flex flex-col p-6", current && "border-brand ring-2 ring-brand/20")}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-xl font-bold">{plan.name}</h3>
                                {current && <Badge tone="iris">Current plan</Badge>}
                            </div>
                            <p className="mt-1 text-sm text-ink-3">{plan.tagline}</p>
                            <p className="mt-5 font-display text-4xl font-bold tracking-tight">
                                {plan.prices ? formatMoney(price, currency) : formatMoney(0, currency)}
                                <span className="ml-1.5 text-base font-medium text-ink-3">{plan.prices ? (interval === "ANNUAL" ? "/ year" : "/ month") : "forever"}</span>
                            </p>
                            {plan.prices && interval === "ANNUAL" && saving && <p className="mt-1 text-sm font-semibold text-mint-ink">Save {formatMoney(saving.amount, currency)} ({saving.monthsFree} months free)</p>}
                            <ul className="mt-5 flex-1 space-y-3 text-ink-2">
                                {[
                                    limitText(plan.limits.maxProjects, "projects"),
                                    limitText(plan.limits.maxMembersPerProject, "members per project"),
                                    plan.limits.attachments ? `File attachments (${plan.limits.maxFileMB} MB per file, ${plan.limits.storageGB} GB storage)` : null,
                                    "Tasks, board, calendar, analytics and activity log",
                                ].filter(Boolean).map((t) => (
                                    <li key={t} className="flex items-start gap-2.5"><CheckIcon className="mt-0.5 size-4 shrink-0 text-mint-ink" />{t}</li>
                                ))}
                            </ul>
                            {plan.key === "PRO" && data.enabled && data.canManage && (
                                <div className="mt-6">
                                    <button onClick={pay} disabled={busy || !data.providerConfigured} title={data.providerConfigured ? undefined : "Payments aren't connected yet"} className="btn btn-primary btn-lg w-full">
                                        {busy ? "Opening checkout…" : isPro ? `Extend by ${interval === "ANNUAL" ? "1 year" : "1 month"}` : "Upgrade to Pro"}
                                    </button>
                                    {!data.providerConfigured
                                        ? <p className="mt-3 flex items-start gap-2 text-sm text-ink-3"><InfoIcon className="mt-0.5 size-4 shrink-0" />Payments aren't connected on this installation yet.</p>
                                        : <p className="mt-3 text-xs text-ink-3">Secure checkout by Flutterwave: card, bank transfer and more. You pay for one period at a time.</p>}
                                </div>
                            )}
                        </section>
                    );
                })}
            </div>

            {data.enabled && !data.canManage && <p className="text-sm text-ink-3">Only workspace admins can change the plan.</p>}

            {data.payments.length > 0 && (
                <section className="card overflow-hidden">
                    <h2 className="border-b border-line px-5 py-4 text-base font-bold">Payment history</h2>
                    <ul className="divide-y divide-line">
                        {data.payments.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                                <span>Pro, {p.interval === "ANNUAL" ? "annual" : "monthly"}</span>
                                <span className="text-ink-3">{formatDate(p.paidAt)}</span>
                                <span className="font-semibold">{formatMoney(p.amount, p.currency)}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
