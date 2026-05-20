"use client";

import { TModelKey, useModelList } from "@/hooks/use-model-list";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { ModelIcon } from "./model-icon";
import { AlertCircle, DollarSign } from "lucide-react";

interface ModelCost {
  id: string;
  name: string;
  provider: string;
  inputCostPer1kTokens: string;
  outputCostPer1kTokens: string;
}

export type TModelSelectWithCosts = {
  selectedModel: TModelKey;
  fullWidth?: boolean;
  variant?: "outline" | "ghost" | "default" | "secondary";
  setSelectedModel: (model: TModelKey) => void;
  className?: string;
  userCredits?: number;
  userPlanAllowedModels?: string[];
};

export const ModelSelectWithCosts = ({
  selectedModel,
  variant,
  fullWidth,
  setSelectedModel,
  className,
  userCredits = 0,
  userPlanAllowedModels = [],
}: TModelSelectWithCosts) => {
  const [isOpen, setIsOpen] = useState(false);
  const [modelCosts, setModelCosts] = useState<Record<string, ModelCost>>({});
  const [loading, setLoading] = useState(true);
  const [lowCreditsWarning, setLowCreditsWarning] = useState(false);

  const { getModelByKey, models, assistants, getAssistantByKey } =
    useModelList();

  const activeAssistant = getAssistantByKey(selectedModel);

  useEffect(() => {
    const fetchModelCosts = async () => {
      try {
        const response = await fetch("/api/billing/models");
        if (response.ok) {
          const data = await response.json();
          const costMap: Record<string, ModelCost> = {};
          (data.models || []).forEach((model: ModelCost) => {
            costMap[model.id] = model;
          });
          setModelCosts(costMap);
        }
      } catch (error) {
        console.error("Failed to fetch model costs:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchModelCosts();
  }, []);

  // Check if user has low credits
  useEffect(() => {
    setLowCreditsWarning(userCredits < 1000); // Less than $1 worth of credits
  }, [userCredits]);

  const isModelAllowed = (modelKey: string) => {
    if (userPlanAllowedModels.length === 0) return true; // All models allowed if no restrictions
    return userPlanAllowedModels.includes(modelKey);
  };

  const getModelCostLabel = (modelKey: string) => {
    const cost = modelCosts[modelKey];
    if (!cost) return null;
    const avgInputCost = parseFloat(cost.inputCostPer1kTokens);
    const avgOutputCost = parseFloat(cost.outputCostPer1kTokens);
    const avgCost = ((avgInputCost + avgOutputCost) / 2).toFixed(4);
    return `~$${avgCost}/1k tokens`;
  };

  return (
    <>
      {lowCreditsWarning && (
        <div className="mb-2 p-2 bg-yellow-500/10 border border-yellow-500/30 rounded text-yellow-600 dark:text-yellow-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>Low credits remaining. Consider upgrading your plan.</span>
        </div>
      )}

      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant={variant || "ghost"}
            className={cn("pl-1 pr-3 gap-2 text-xs md:text-sm", className)}
            size="sm"
          >
            {activeAssistant?.model?.icon("sm")}{" "}
            {activeAssistant?.assistant.name}
            {userCredits > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                ({userCredits.toLocaleString()} credits)
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="bottom"
          align="end"
          sideOffset={4}
          className={cn(
            "text-xs z-[610] md:text-sm max-h-[400px] overflow-y-auto no-scrollbar",
            fullWidth ? "w-full" : "min-w-[300px]"
          )}
        >
          {assistants
            ?.filter((a) => a.type === "base")
            .map((assistant) => {
              const model = getModelByKey(assistant.baseModel);
              const isAllowed = isModelAllowed(assistant.key);
              const costLabel = getModelCostLabel(assistant.key);
              const isSelected = activeAssistant?.assistant.key === assistant.key;

              return (
                <DropdownMenuItem
                  className={cn(
                    "text-xs md:text-sm font-medium",
                    isSelected && "dark:bg-black/30 bg-zinc-50",
                    !isAllowed && "opacity-50 cursor-not-allowed"
                  )}
                  key={assistant.key}
                  disabled={!isAllowed}
                  onClick={() => {
                    if (isAllowed) {
                      setSelectedModel(assistant.key);
                      setIsOpen(false);
                    }
                  }}
                >
                  <div className="flex items-center justify-between w-full gap-4">
                    <div className="flex items-center gap-2">
                      {assistant.type === "base" ? (
                        model?.icon("sm")
                      ) : (
                        <ModelIcon type="custom" size="sm" />
                      )}
                      <div className="flex flex-col">
                        <span>{assistant.name}</span>
                        {costLabel && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {costLabel}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {model?.isNew && <Badge variant="default">New</Badge>}
                      {!isAllowed && (
                        <Badge variant="secondary" className="text-xs">
                          Plan restricted
                        </Badge>
                      )}
                    </div>
                  </div>
                </DropdownMenuItem>
              );
            })}

          {/* Credits Info Footer */}
          <div className="border-t border-slate-200 dark:border-slate-700 mt-2 pt-2 px-2">
            <div className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-900 rounded text-xs">
              <div className="flex items-center gap-2">
                <DollarSign className="w-3 h-3" />
                <span>Your credits</span>
              </div>
              <span className={userCredits < 1000 ? "text-red-600 dark:text-red-400 font-semibold" : ""}>
                {userCredits.toLocaleString()}
              </span>
            </div>
            {userCredits < 1000 && (
              <button className="mt-2 w-full px-2 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors">
                Upgrade Plan
              </button>
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
