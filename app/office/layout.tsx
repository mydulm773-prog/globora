import OfficeAuthGate from "./OfficeAuthGate";

export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return <OfficeAuthGate>{children}</OfficeAuthGate>;
}
