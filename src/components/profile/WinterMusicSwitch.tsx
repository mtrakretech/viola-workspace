import { Music2 } from 'lucide-react';
import { useSnowMode } from '../ui/snow-mode';
import { setWinterMusic, useWinterMusic } from '../ui/winter-music';

export function WinterMusicSwitch() {
  const winter = useSnowMode();
  const status = useWinterMusic();
  const enabled = status === 'starting' || status === 'playing' || status === 'paused';
  const descriptions = {
    off: 'Soft winter bells · tap to play',
    starting: 'Starting music…',
    playing: 'Playing softly · tap to turn off',
    paused: 'Music paused · tap to turn off',
    error: 'Music could not start · tap to retry',
  };
  return <button
    type="button"
    role="switch"
    aria-label="Winter Music"
    aria-checked={enabled}
    aria-describedby="winter-music-description"
    disabled={!winter}
    className="profile-action profile-action-card snow-mode-switch"
    onClick={() => void setWinterMusic(!enabled)}
  >
    <span className="profile-action-icon" aria-hidden="true"><Music2 size={18} /></span>
    <span className="profile-action-copy">
      <strong>Winter Music</strong>
      <small id="winter-music-description" aria-live="polite">{winter ? descriptions[status] : 'Turn on Snow Mode to play'}</small>
    </span>
    <span className="snow-mode-track" aria-hidden="true" />
  </button>;
}
