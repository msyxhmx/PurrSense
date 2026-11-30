// The 48 icons from design/web/assets/icons, drawn in the current text colour.

const raw = import.meta.glob('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const icons: Record<string, string> = {}
for (const [path, svg] of Object.entries(raw)) {
  const name = path.split('/').pop()!.replace('.svg', '')
  icons[name] = svg
    .replace(/#1C181C/gi, 'currentColor')
    .replace(/ width="24" height="24"/, '')
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
}

export type IconName =
  | 'alert' | 'bed' | 'bell' | 'blur' | 'book' | 'camera' | 'check-circle' | 'check' | 'chevron-down' | 'chevron-left'
  | 'chevron-right' | 'chip' | 'circle' | 'clock' | 'cloud-off' | 'cloud' | 'cross' | 'dot-circle' | 'download' | 'drag'
  | 'drop' | 'eye-off' | 'eye' | 'fork' | 'home' | 'image' | 'info' | 'laptop' | 'list' | 'lock' | 'lungs' | 'minus-circle'
  | 'moon' | 'paw' | 'photos' | 'plus' | 'question' | 'rain' | 'refresh' | 'rule' | 'scan' | 'settings' | 'smile'
  | 'sparkle' | 'stethoscope' | 'upload' | 'user' | 'x'

export function Icon({ name, className, size }: { name: IconName; className?: string; size?: number }) {
  return (
    <span
      className={'icon ' + (className ?? '')}
      style={{ display: 'inline-flex', flex: 'none', ...(size ? { ['--i' as string]: `${size}px` } : {}) }}
      dangerouslySetInnerHTML={{ __html: icons[name] ?? '' }}
    />
  )
}
