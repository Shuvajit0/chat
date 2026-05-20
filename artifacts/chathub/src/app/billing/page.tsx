"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Flex } from "@/components/ui/flex";
import { CreditCard, TrendingUp, AlertCircle, RefreshCw } from "lucide-react";

interface Subscription {
  id: string;
  planName: string;
  currentCredits: number;
  monthlyCredits: number;
  creditsUsedThisMonth: number;
  status: string;
}

interface Plan {
  name: string;
  monthlyPrice: string;
  monthlyCredits: number;
  maxRequestsPerDay: number;
}

interface UsageStats {
  totalLogs: number;
  totalTokens: number;
  totalCost: string;
  byModel: Record<string, { calls: number; tokens: number; cost: string }>;
  recentUsage: any[];
}

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [subRes, usageRes] = await Promise.all([
        fetch("/api/billing/subscription"),
        fetch("/api/billing/usage"),
      ]);

      if (!subRes.ok || !usageRes.ok) {
        throw new Error("Failed to fetch billing data");
      }

      const subData = await subRes.json();
      const usageData = await usageRes.json();

      setSubscription(subData.subscription);
      setPlan(subData.plan);
      setUsage(usageData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load billing data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">Loading billing information...</div>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 mx-auto text-yellow-500" />
          <p className="text-lg">No subscription found</p>
          <Button onClick={() => router.push("/pricing")}>Choose a Plan</Button>
        </div>
      </div>
    );
  }

  const creditsUsedPercentage = plan
    ? ((subscription.creditsUsedThisMonth / subscription.monthlyCredits) * 100).toFixed(1)
    : 0;

  const creditsRemaining = subscription.currentCredits;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Billing & Credits</h1>
            <p className="text-slate-400 mt-1">
              Manage your subscription and monitor API usage
            </p>
          </div>
          <Button
            onClick={fetchData}
            variant="outline"
            size="icon"
            className="text-slate-300 border-slate-600 hover:bg-slate-700"
          >
            <RefreshCw className="w-5 h-5" />
          </Button>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500 text-red-500 rounded-lg">
            {error}
          </div>
        )}

        {/* Current Plan */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-white">Current Plan</h2>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                subscription.status === "active"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-yellow-500/20 text-yellow-300"
              }`}
            >
              {subscription.status}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <p className="text-slate-400 text-sm">Plan</p>
              <p className="text-xl font-semibold text-white">{subscription.planName}</p>
            </div>
            <div>
              <p className="text-slate-400 text-sm">Monthly Price</p>
              <p className="text-xl font-semibold text-white">${plan?.monthlyPrice}</p>
            </div>
            <div>
              <p className="text-slate-400 text-sm">Max Daily Requests</p>
              <p className="text-xl font-semibold text-white">
                {plan?.maxRequestsPerDay.toLocaleString()}
              </p>
            </div>
          </div>

          <Button onClick={() => router.push("/pricing")}>Change Plan</Button>
        </div>

        {/* Credits Overview */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Available Credits */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <CreditCard className="w-5 h-5 text-blue-400" />
              <h3 className="text-lg font-semibold text-white">Available Credits</h3>
            </div>
            <p className="text-4xl font-bold text-white mb-2">
              {creditsRemaining.toLocaleString()}
            </p>
            <p className="text-slate-400">Ready to use</p>
          </div>

          {/* Monthly Usage */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="w-5 h-5 text-purple-400" />
              <h3 className="text-lg font-semibold text-white">Monthly Usage</h3>
            </div>
            <p className="text-4xl font-bold text-white mb-2">
              {creditsUsedPercentage}%
            </p>
            <p className="text-slate-400 text-sm">
              {subscription.creditsUsedThisMonth.toLocaleString()} of{" "}
              {subscription.monthlyCredits.toLocaleString()} credits used
            </p>

            {/* Progress bar */}
            <div className="mt-4 bg-slate-700 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-full transition-all duration-300"
                style={{ width: `${Math.min(parseFloat(creditsUsedPercentage as string), 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Usage Statistics */}
        {usage && (
          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Usage Statistics</h3>

            <div className="grid grid-cols-3 gap-4 mb-6">
              <div>
                <p className="text-slate-400 text-sm">Total API Calls</p>
                <p className="text-2xl font-bold text-white">{usage.totalLogs}</p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Total Tokens</p>
                <p className="text-2xl font-bold text-white">
                  {(usage.totalTokens / 1000).toFixed(1)}K
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Total Cost</p>
                <p className="text-2xl font-bold text-white">${usage.totalCost}</p>
              </div>
            </div>

            {/* Model Breakdown */}
            {Object.keys(usage.byModel).length > 0 && (
              <div className="border-t border-slate-700 pt-6">
                <h4 className="font-semibold text-white mb-4">Usage by Model</h4>
                <div className="space-y-3">
                  {Object.entries(usage.byModel).map(([modelId, stats]: any) => (
                    <div key={modelId} className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg">
                      <div>
                        <p className="font-medium text-white">{modelId}</p>
                        <p className="text-sm text-slate-400">
                          {stats.calls} calls • {(stats.tokens / 1000).toFixed(1)}K tokens
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-white">${stats.cost}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Activity */}
        {usage && usage.recentUsage.length > 0 && (
          <div className="mt-8 bg-slate-800/50 border border-slate-700 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {usage.recentUsage.map((log: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 bg-slate-700/20 rounded text-sm"
                >
                  <div className="flex-1">
                    <p className="text-white font-medium">{log.model_id}</p>
                    <p className="text-slate-400 text-xs">
                      {log.input_tokens + log.output_tokens} tokens
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-white">${log.total_cost}</p>
                    <p
                      className={`text-xs ${
                        log.status === "success" ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {log.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
