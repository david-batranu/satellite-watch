/** One-tap switch between sensor-tracked AR look and manual drag-to-look. */

import { useState } from 'react';
import { useEngine } from '../state/engineContext';
import { useAppStore } from '../state/store';
import { IconCompass, IconMove } from './Icons';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function LookModeSwitch() {
  const engine = useEngine();
  const settings = useAppStore((state) => state.settings);
  const snapshot = useAppStore((state) => state.snapshot);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const showToast = useAppStore((state) => state.showToast);
  const [busy, setBusy] = useState(false);

  // No sensor data means the engine falls back to manual drag-to-look, so show
  // Manual as active even before the user explicitly chooses it.
  const sensorsUnavailable = snapshot?.sensor.orientation === 'unavailable';
  const manualActive = settings.manualLook || sensorsUnavailable;

  const chooseManual = () => {
    if (busy) return;
    if (!settings.manualLook) {
      updateSettings({ manualLook: true });
      showToast('Manual mode — drag the sky to look around');
    }
  };

  const chooseSensor = async () => {
    if (busy || !manualActive) return;
    if (!engine) {
      updateSettings({ manualLook: false });
      return;
    }
    setBusy(true);
    try {
      const status = await engine.requestSensors();
      if (status.permission !== 'granted') {
        updateSettings({ manualLook: true });
        showToast(
          status.permission === 'denied'
            ? 'Motion access denied — staying in manual mode'
            : 'No motion sensors — staying in manual mode',
        );
        return;
      }
      // Events arrive asynchronously after the permission tap; give them a
      // moment so a device with no real motion stream doesn't look "stuck".
      let orientation = status.orientation;
      for (let attempt = 0; attempt < 10 && orientation === 'unavailable'; attempt++) {
        await wait(80);
        orientation = engine.getSensorStatus().orientation;
      }
      if (orientation === 'unavailable') {
        updateSettings({ manualLook: true });
        showToast('No motion data — staying in manual mode');
        return;
      }
      updateSettings({ manualLook: false });
      showToast(
        orientation === 'relative'
          ? 'Sensor mode — no compass; drag to aim or calibrate north'
          : 'Sensor mode — point your phone at the sky',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mode-row">
      <div className="mode-switch" role="group" aria-label="Look mode">
        <button
          type="button"
          className={`mode-switch__item ${manualActive ? '' : 'is-active'}`}
          aria-pressed={!manualActive}
          disabled={busy}
          onClick={chooseSensor}
          title="Track the sky with the phone's motion sensors"
        >
          <IconCompass size={15} />
          Sensor
        </button>
        <button
          type="button"
          className={`mode-switch__item ${manualActive ? 'is-active' : ''}`}
          aria-pressed={manualActive}
          disabled={busy}
          onClick={chooseManual}
          title="Drag the sky yourself"
        >
          <IconMove size={15} />
          Manual
        </button>
      </div>
    </div>
  );
}
