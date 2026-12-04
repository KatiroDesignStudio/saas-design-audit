import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function InfoCard({ title, value, trend }: { title: string; value: string; trend: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <span className="rounded-full bg-blue-600 px-2 py-1 text-xs text-white">Actif</span>
      </div>
      <p className="mt-2 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{trend}</p>
      <ul className="mt-4 space-y-1 text-sm">
        <li>{value}</li>
        <li>{trend}</li>
      </ul>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" size="sm">Modifier</Button>
        <Button size="sm">Enregistrer</Button>
      </div>
    </div>
  );
}

export default function Settings() {
  return (
    <section className="p-8" data-testid="reglages">
      <InfoCard title="Abonnement" value="Pro" trend="Renouvelé le 3 mars" />
      <label htmlFor="nom" className="text-sm">Nom</label>
      <Input id="nom" placeholder="Votre nom" />
      <input id="ville" className="outline-none border px-2" placeholder="Ville" />
      <p className="text-[13px] text-[#64748b]">Les modifications sont enregistrées.</p>
    </section>
  );
}
