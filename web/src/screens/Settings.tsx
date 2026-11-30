// Settings (10-settings): TwoBrain, privacy and the sample note. In sample mode it also shows the
// three Chrome AI states (11-chrome-ai-states).

import { useApp } from '../app/context'
import type { Brain } from '../core/models'
import { Icon, type IconName } from '../ui/Icon'
import { BrainBadge, ChromeAIBanner, Disclaimer, SampleTag } from '../ui/kit'

export function Settings() {
  const { model, state } = useApp()
  const ready = state.chromeAI === 'ready'
  const rows: [IconName, string, string, Brain][] = [
    ['laptop', 'Finding and recognising the cat', 'On this computer', 'ON_DEVICE'],
    ['cloud', 'Reading the face', 'Cloud, cat crop only', 'CLOUD'],
    ready ? ['laptop', 'Notes and trends', 'On this computer, cloud if needed', 'ON_DEVICE'] : ['cloud', 'Notes and trends', 'Cloud, until Chrome has Gemini Nano', 'CLOUD'],
    ['cloud', 'Deep Check', 'Cloud, for a high score or visible signs', 'CLOUD'],
  ]
  const aiLine = {
    ready: 'available (Gemini Nano)', download: 'can be downloaded', downloading: 'downloading', cloud: 'not on this device', checking: 'checking',
  }[state.chromeAI]
  return (
    <div className="narrow">
      <h1 className="t-display mt32">Settings</h1>
      <h2 className="t-section mt24">TwoBrain</h2>
      <div className="mt16"><ChromeAIBanner state={state.chromeAI} progress={state.downloadProgress} onDownload={() => void model.downloadOnDevice()} /></div>
      <div className="list mt16">
        {rows.map(([icon, title, sub, brain]) => (
          <div key={title} className="set-row">
            <Icon name={icon} className={brain === 'ON_DEVICE' ? 'c-calm' : 'c-accent'} />
            <div><div className="t-headline">{title}</div><div className="t-sub ink2">{sub}</div></div>
            <BrainBadge brain={brain} />
          </div>
        ))}
      </div>
      <p className="t-foot ink2 mt12">Chrome built-in AI: {aiLine}. Without it, every step uses cloud AI and the app works the same.</p>

      <h2 className="t-section mt32">Privacy</h2>
      <div className="list mt16">
        <div className="set-row"><Icon name="lock" className="c-calm" /><div><div className="t-headline">Cat photos</div><div className="t-sub ink2">Stored in this browser only</div></div><span /></div>
        <div className="set-row"><Icon name="list" className="c-calm" /><div><div className="t-headline">Readings</div><div className="t-sub ink2">{model.isSample ? 'Sample readings, kept in this browser' : 'Saved to your own account'}</div></div><span /></div>
      </div>

      {model.isSample && (
        <>
          <div className="mt24"><SampleTag /></div>
          <p className="mt12">These cats and readings are made up, because this build has no Firebase config. The photos are other cats, free to reuse, from Wikimedia Commons.</p>
          <h2 className="t-section mt32">Chrome on-device AI: three states</h2>
          <p className="t-sub ink2 mt8">Every step has a cloud path, so the app works the same in all three; only the badges in the trace change. Pick one to see the app in that state.</p>
          <div className="stack g16 mt16">
            {(['ready', 'download', 'cloud'] as const).map((s) => (
              <a key={s} href={`?ai=${s}#/settings`} aria-label={`Show the app with Chrome AI ${s}`} style={{ outline: state.chromeAI === s ? '2px solid var(--color-accent)' : undefined, borderRadius: 20 }}>
                <ChromeAIBanner state={s} demo />
              </a>
            ))}
          </div>
        </>
      )}
      <Disclaimer />
    </div>
  )
}
