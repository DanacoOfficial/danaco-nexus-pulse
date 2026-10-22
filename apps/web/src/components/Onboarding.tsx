"use client";
import type * as React from "react";
import { useState } from "react";
import type { MessageKey } from "@/lib/i18n/core";
import { useI18n } from "@/state/i18n";
import { Button, Modal } from "./ui";

const STEPS: readonly { title: MessageKey; text: MessageKey }[] = [
  { title: "onboarding.step1.title", text: "onboarding.step1.text" },
  { title: "onboarding.step2.title", text: "onboarding.step2.text" },
  { title: "onboarding.step3.title", text: "onboarding.step3.text" },
  { title: "onboarding.step4.title", text: "onboarding.step4.text" },
];

export function Onboarding({ open, onFinish }: { open: boolean; onFinish: () => void }): React.JSX.Element | null {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const current = STEPS[step]!;

  return (
    <Modal
      open={open}
      title={t("onboarding.title")}
      onClose={onFinish}
      footer={
        <>
          <Button variant="ghost" onClick={onFinish}>
            {t("onboarding.skip")}
          </Button>
          <Button variant="primary" onClick={() => (last ? onFinish() : setStep(step + 1))}>
            {last ? t("onboarding.start") : t("common.next")}
          </Button>
        </>
      }
    >
      <div className="nz-onboarding">
        <ol className="nz-steps" aria-label={`${step + 1} / ${STEPS.length}`}>
          {STEPS.map((_, index) => (
            <li key={index} data-active={index === step} data-done={index < step} />
          ))}
        </ol>
        <h3>{t(current.title)}</h3>
        <p>{t(current.text)}</p>
      </div>
    </Modal>
  );
}
