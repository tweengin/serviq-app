"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

export interface StepperStep {
  id: string;
  title: string;
  shortLabel: string;
}

interface StepperProps {
  steps: StepperStep[];
  currentStep: number;
  onStepChange: (index: number) => void;
  canAdvance?: boolean;
  children: React.ReactNode;
}

export function Stepper({
  steps,
  currentStep,
  onStepChange,
  canAdvance = true,
  children,
}: StepperProps) {
  return (
    <div className="space-y-4">
      {/* Compact Step Indicator */}
      <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
        {steps.map((step, idx) => {
          const isDone = idx < currentStep;
          const isCurrent = idx === currentStep;
          const clickable = idx <= currentStep || (idx === currentStep + 1 && canAdvance);

          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onStepChange(idx)}
                className={`flex min-h-10 items-center gap-2 rounded-xl px-2 py-1 text-left transition ${
                  clickable ? "cursor-pointer" : "cursor-default opacity-75"
                }`}
              >
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition ${
                    isDone
                      ? "bg-digital-green text-white"
                      : isCurrent
                        ? "bg-electric text-white shadow-xs"
                        : "border border-slate-300 bg-cloud text-slate-500"
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span
                  className={`text-xs font-extrabold ${
                    isCurrent
                      ? "text-navy"
                      : isDone
                        ? "text-digital-green"
                        : "text-slate-muted"
                  }`}
                >
                  {step.shortLabel}
                </span>
              </button>

              {idx < steps.length - 1 && (
                <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <motion.div
                    initial={false}
                    animate={{ width: currentStep > idx ? "100%" : "0%" }}
                    transition={{ duration: 0.28, ease: "easeOut" }}
                    className="h-full bg-digital-green"
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={steps[currentStep]?.id ?? currentStep}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
