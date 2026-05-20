"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Flex } from "@/components/ui/flex";
import { Check } from "lucide-react";

interface Plan {
  id: string;
  name: string;
  monthlyPrice: string;
  monthlyCredits: number;
  maxRequestsPerDay: number;
  features: string[];
  description?: string;
}

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await fetch("/api/billing/plans");
        if (!response.ok) throw new Error("Failed to fetch plans");
        const data = await response.json();
        setPlans(data.plans || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load plans");
      } finally {
        setLoading(false);
      }
    };

    fetchPlans();
  }, []);

  const handleUpgrade = async (planId: string) => {
    try {
      const response = await fetch("/api/billing/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      if (response.ok) {
        router.push("/billing");
      } else {
        setError("Failed to upgrade plan");
      }
    } catch (err) {
      setError("Error upgrading plan");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">Loading plans...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Simple, Transparent Pricing
          </h1>
          <p className="text-xl text-slate-300 max-w-2xl mx-auto">
            Choose the perfect plan for your AI assistant needs. All plans include unlimited chat history and model switching.
          </p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500 text-red-500 rounded-lg text-center">
            {error}
          </div>
        )}

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 lg:gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="relative bg-slate-800/50 border border-slate-700 rounded-2xl p-8 hover:border-slate-500 transition-colors duration-200"
            >
              {/* Plan Name */}
              <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>
              {plan.description && (
                <p className="text-slate-400 text-sm mb-4">{plan.description}</p>
              )}

              {/* Price */}
              <div className="mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-white">
                    ${plan.monthlyPrice}
                  </span>
                  <span className="text-slate-400">/month</span>
                </div>
              </div>

              {/* Credits & Limits */}
              <div className="mb-6 space-y-3 pb-6 border-b border-slate-700">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">Monthly Credits</span>
                  <span className="font-semibold text-white">
                    {plan.monthlyCredits.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">Daily Requests</span>
                  <span className="font-semibold text-white">
                    {plan.maxRequestsPerDay.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Features */}
              <ul className="space-y-3 mb-8">
                {(plan.features || []).map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{feature}</span>
                  </li>
                ))}
              </ul>

              {/* CTA Button */}
              <Button
                onClick={() => handleUpgrade(plan.id)}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
              >
                Get Started
              </Button>
            </div>
          ))}
        </div>

        {/* FAQ or Additional Info */}
        <div className="mt-16 text-center">
          <p className="text-slate-400">
            Need help choosing? Contact us at{" "}
            <a href="mailto:support@example.com" className="text-blue-400 hover:text-blue-300">
              support@example.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
