import { Zap } from 'lucide-react';
import { GlassButton } from './glass-button';

export default function GlassButtonDemo() {
  return (
    <div className="relative flex min-h-screen flex-wrap items-center justify-center gap-6 p-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: 'radial-gradient(#ffffff4d 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
      <GlassButton size="sm">Small</GlassButton>
      <GlassButton contentClassName="flex items-center gap-2">
        Generate <Zap size={20} aria-hidden="true" />
      </GlassButton>
      <GlassButton size="lg">Submit</GlassButton>
      <GlassButton size="icon" aria-label="Generate"><Zap size={20} aria-hidden="true" /></GlassButton>
    </div>
  );
}
