import { AppProvider, useApp } from "@/lib/context";
import Onboarding from "@/pages/Onboarding";
import MainLayout from "@/pages/MainLayout";

function AppContent() {
  const { session } = useApp();
  return session ? <MainLayout /> : <Onboarding />;
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
