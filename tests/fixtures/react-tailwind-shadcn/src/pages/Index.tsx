import { Button } from "@/components/ui/button";
import { CustomButton } from "@/components/CustomButton";

function StatCard({ title, value, trend }: { title: string; value: string; trend: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <span className="rounded-full bg-blue-600 px-2 py-1 text-xs text-white">Nouveau</span>
      </div>
      <p className="mt-2 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{trend}</p>
      <ul className="mt-4 space-y-1 text-sm">
        <li>{value}</li>
        <li>{trend}</li>
      </ul>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" size="sm">Détails</Button>
        <Button size="sm">Exporter</Button>
      </div>
    </div>
  );
}

export default function Index() {
  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="titre-marque" style={{ color: "#2563eb" }}>
        Tableau de bord
      </h1>
      <StatCard title="Ventes" value="1 240" trend="+12 % ce mois" />
      <div className="mt-6 flex gap-4">
        <Button className="rounded-full">Créer un projet</Button>
        <CustomButton label="Ancien bouton" />
        <button type="button" className="rounded border px-3 py-1">Annuler</button>
      </div>
    </main>
  );
}
