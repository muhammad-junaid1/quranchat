import { AppProvider, useApp } from "@/lib/context";
import Onboarding from "@/pages/Onboarding";
import MainLayout from "@/pages/MainLayout";

function AppContent() {
  const { state } = useApp();

  if (!state.currentUser) {
    return <Onboarding />;
  }

  return <MainLayout />;
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
