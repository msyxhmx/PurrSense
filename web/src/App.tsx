import { useEffect } from 'react'
import { useApp, href, type Route } from './app/context'
import { Icon, type IconName } from './ui/Icon'
import { SampleTag } from './ui/kit'
import { mascot } from './ui/art'
import { greeting } from './ui/format'
import { Home } from './screens/Home'
import { ScanPage } from './screens/Scan'
import { History } from './screens/History'
import { Learn } from './screens/Learn'
import { Settings } from './screens/Settings'
import { CatPage } from './screens/CatPage'
import { SavedReading } from './screens/SavedReading'
import { Sheets } from './screens/Sheets'

const TABS: [Route['name'], string, IconName][] = [
  ['home', 'Home', 'home'], ['scan', 'Scan', 'scan'], ['history', 'History', 'clock'], ['learn', 'Learn', 'book'],
]

function activeTab(r: Route): Route['name'] {
  if (r.name === 'cat') return 'home'
  if (r.name === 'reading') return 'history'
  return r.name
}

function Tabs({ className }: { className: string }) {
  const { route } = useApp()
  const on = activeTab(route)
  return (
    <nav className={className} aria-label="Main">
      {TABS.map(([name, label, icon]) => (
        <a key={name} href={href({ name } as Route)} className={'tab' + (on === name ? ' on' : '')} aria-current={on === name ? 'page' : undefined}>
          <Icon name={icon} /><span>{label}</span>
        </a>
      ))}
    </nav>
  )
}

function Bell() {
  const { model, state, go } = useApp()
  const worries = state.ready ? model.worries() : []
  return (
    <button className="round-icon" aria-label={worries.length ? `${worries.length} cat may be in pain` : 'No alerts'}
      onClick={() => (worries[0] ? go({ name: 'cat', id: worries[0].cat.id }) : go({ name: 'history' }))}>
      <Icon name="bell" />{worries.length > 0 && <i className="dot" />}
    </button>
  )
}

function TopBar() {
  const { model } = useApp()
  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <img src={mascot} alt="" />
        <div><b>PurrSense</b><span>{greeting()}</span></div>
      </a>
      <Tabs className="tabs" />
      <div className="top-right">
        {model.isSample && <SampleTag />}
        <Bell />
        <a className="round-icon" href="#/settings" aria-label="Settings"><Icon name="user" /></a>
      </div>
    </header>
  )
}

function PhoneHead() {
  const { model } = useApp()
  return (
    <header className="phone-head">
      <a className="round-icon" href="#/settings" aria-label="Settings"><Icon name="user" /></a>
      <div className="grow"><b>PurrSense</b><span>{greeting()}</span></div>
      {model.isSample && <SampleTag />}
      <Bell />
    </header>
  )
}

export default function App() {
  const { route, state } = useApp()
  // A scan in progress always shows on the Scan tab.
  useEffect(() => {
    if (state.scanning && route.name !== 'scan') location.hash = '#/scan'
  }, [state.scanning]) // eslint-disable-line react-hooks/exhaustive-deps

  const scanFlow = route.name === 'scan' && state.scanning
  let page
  switch (route.name) {
    case 'home': page = <Home />; break
    case 'scan': page = <ScanPage />; break
    case 'history': page = <History />; break
    case 'learn': page = <Learn />; break
    case 'settings': page = <Settings />; break
    case 'cat': page = <CatPage id={route.id} />; break
    case 'reading': page = <SavedReading catId={route.catId} id={route.id} />; break
  }
  return (
    <div className="shell">
      <TopBar />
      {!scanFlow && <PhoneHead />}
      <main className="page">{page}</main>
      {!scanFlow && <Tabs className="tabbar" />}
      <Sheets />
    </div>
  )
}
