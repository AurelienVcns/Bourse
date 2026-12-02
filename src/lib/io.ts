import { useAppStore } from '../state/store';
import { toast } from '../state/toast';

/** Downloads the full lab state (parameters, scenarios, profiles, preferences) as JSON. */
export function exportJson() {
  const payload = useAppStore.getState().exportData();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wealth-lab-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('Simulation exportée', { description: 'Fichier JSON téléchargé — réimportable à tout moment.' });
}

/** Opens a file picker and restores a previously exported JSON file. */
export function importJson() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      toast('Fichier trop volumineux', { tone: 'error', description: 'Limite : 2 Mo.' });
      return;
    }
    try {
      const text = await file.text();
      const result = useAppStore.getState().importData(JSON.parse(text));
      if (result.ok) toast('Simulation importée', { description: file.name });
      else toast('Import impossible', { tone: 'error', description: result.error });
    } catch {
      toast('Import impossible', { tone: 'error', description: 'Le fichier n’est pas un JSON valide.' });
    }
  };
  input.click();
}
