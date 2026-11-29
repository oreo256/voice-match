import { Layout } from './components/Layout'
import { useRoute } from './lib/router'
import { ArtistsPage } from './pages/ArtistsPage'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { MeasurePage } from './pages/MeasurePage'
import { RealtimePage } from './pages/RealtimePage'
import { ResultPage } from './pages/ResultPage'
import { SettingsPage } from './pages/SettingsPage'
import { SongsPage } from './pages/SongsPage'
import { AppStateProvider } from './state/AppStateProvider'

function Routes() {
  const route = useRoute()

  let page
  switch (route.path) {
    case '/realtime':
      page = <RealtimePage />
      break
    case '/measure':
      page = <MeasurePage />
      break
    case '/result':
      page = <ResultPage recordId={route.params[0]} />
      break
    case '/artists':
      page = <ArtistsPage />
      break
    case '/songs':
      page = <SongsPage />
      break
    case '/history':
      page = <HistoryPage />
      break
    case '/settings':
      page = <SettingsPage />
      break
    default:
      page = <HomePage notFound={route.notFound} />
  }

  return <Layout current={route.path}>{page}</Layout>
}

export default function App() {
  return (
    <AppStateProvider>
      <Routes />
    </AppStateProvider>
  )
}
