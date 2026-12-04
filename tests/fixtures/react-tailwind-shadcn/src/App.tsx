import Index from "./pages/Index";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Index />
      <Settings />
    </div>
  );
}
