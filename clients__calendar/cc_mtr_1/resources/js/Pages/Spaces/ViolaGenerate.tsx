import { useEffect, useState } from 'react';

export default function ViolaGenerate({ onInsert }: { onInsert: (text: string) => void }) {
    const [models, setModels] = useState<{ modelId: string; displayName: string }[]>([]);
    const [model, setModel] = useState('');
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => { fetch('/api/models').then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Unable to load Viola AI models.'); setModels(body.models || []); setModel(body.models?.[0]?.modelId || ''); }).catch(e => setError(e.message)); }, []);
    const generate = async () => {
        setBusy(true); setError(''); setResult('');
        try {
            const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: prompt, modelId: model }) });
            if (!response.ok) throw new Error((await response.json()).error || 'Generation failed.');
            const reader = response.body?.getReader();
            if (!reader) throw new Error('Generation stream unavailable.');
            const decoder = new TextDecoder(); let buffer = '';
            while (true) {
                const chunk = await reader.read();
                buffer += decoder.decode(chunk.value, { stream: !chunk.done });
                const lines = buffer.split('\n'); buffer = lines.pop() || '';
                for (const line of lines) if (line.startsWith('data:')) {
                    try { const data = JSON.parse(line.slice(5)); if (data.type === 'content') setResult(current => current + data.delta); if (data.type === 'error') setError(data.error || data.message || 'Generation failed.'); } catch { /* Ignore non-JSON stream markers. */ }
                }
                if (chunk.done) break;
            }
        } catch (e) { setError(e instanceof Error ? e.message : 'Generation failed.'); } finally { setBusy(false); }
    };
    return <div className="space-ai"><strong>Viola AI · Text generation</strong><select aria-label="AI model" value={model} onChange={e => setModel(e.target.value)}>{models.map(m => <option key={m.modelId} value={m.modelId}>{m.displayName}</option>)}</select><textarea aria-label="Generation prompt" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Describe the content you need…"/><button type="button" disabled={busy || !prompt.trim() || !model} onClick={generate}>{busy ? 'Generating…' : 'Generate'}</button>{error && <p role="alert">{error}</p>}{result && <><textarea aria-label="Generated text" value={result} onChange={e => setResult(e.target.value)}/><button type="button" disabled={busy} onClick={() => onInsert(result)}>Add to canvas</button></>}</div>;
}
