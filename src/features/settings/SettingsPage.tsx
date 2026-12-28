import type { StorageProtection } from '../../app/useStorageProtection'
import { Page } from '../../ui/Page'
import { BackupSection } from './BackupSection'
import { SewingSection } from './SewingSection'

const protectionMessages: Record<StorageProtection, string> = {
  checking: 'Checking…',
  protected: 'On. This device will not clear your designs to free up space.',
  notProtected:
    'Off. This device could clear your designs if it runs low on space. Opening the app from the Home Screen usually turns this on.',
  unavailable: 'This browser cannot protect saved designs.',
}

export function SettingsPage({ storageProtection }: { storageProtection: StorageProtection }) {
  return (
    <Page title="Settings">
      <BackupSection />
      <SewingSection />
      <section className="mt-5 rounded-xl border border-ink/15 bg-white p-5">
        <h2 className="text-2xl">Storage protection</h2>
        <p className="mt-1">{protectionMessages[storageProtection]}</p>
      </section>
    </Page>
  )
}
