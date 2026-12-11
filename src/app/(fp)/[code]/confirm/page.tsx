import TaisiMark from "@/fp/components/TaisiMark";
import ConfirmForm from "@/fp/components/ConfirmForm";
import { asset } from "@/fp/assets";

export const metadata = { title: "Confirm your spot | TAISI Fellowship" };

// The public confirmation form: no account needed. Answers go to the
// Confirmation Form table in Airtable.
export default function Confirm() {
  return (
    <div className="fellow-look">
      <img className="fl-wash is-top" src={asset("/assets/wash-portrait-lilac.svg")} alt="" />
      <header className="fl-top is-flat">
        <div className="mx-auto flex max-w-[680px] items-center gap-3 px-4 py-4 sm:px-6">
          <TaisiMark detail="compact" className="h-8 w-8 shrink-0" />
          <span className="fl-brand">TAISI Fellowship</span>
        </div>
      </header>
      <main className="mx-auto max-w-[680px] px-4 pt-10 pb-28 sm:px-6 sm:pt-14">
        <h1 className="text-[clamp(32px,4vw,44px)] leading-[1.08] tracking-[-0.018em]">Confirm your spot</h1>
        <ConfirmForm />
      </main>
    </div>
  );
}
