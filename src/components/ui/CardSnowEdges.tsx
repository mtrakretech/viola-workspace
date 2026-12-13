import { useSnowMode } from './snow-mode';
import './snow-caps.css';

export function CardSnowEdges() {
  if (!useSnowMode()) return null;
  return (
    <span className="card-snow-banks" aria-hidden="true">
      <span className="card-snow-corner card-snow-corner-left" />
      <span className="card-snow-corner card-snow-corner-right" />
    </span>
  );
}
