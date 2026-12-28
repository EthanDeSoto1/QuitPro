import { Navigate, Route, Routes } from 'react-router'
import { AppliquePage } from '../features/applique/AppliquePage'
import { DesignEditorPage } from '../features/applique/DesignEditorPage'
import { DesignPrintPage } from '../features/applique/DesignPrintPage'
import { BlockEditorPage } from '../features/blocks/BlockEditorPage'
import { BlocksPage } from '../features/blocks/BlocksPage'
import { FabricPage } from '../features/fabric/FabricPage'
import { PrintsProvider } from '../features/fabric/prints'
import { BlockGuidePage } from '../features/guide/BlockGuidePage'
import { SewingPage } from '../features/guide/SewingPage'
import { QuiltEditorPage } from '../features/quilts/QuiltEditorPage'
import { QuiltGuidePage } from '../features/quilts/QuiltGuidePage'
import { QuiltsPage } from '../features/quilts/QuiltsPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { ToastArea } from '../ui/toasts'
import { BackupReminder } from './BackupReminder'
import { InstallGuide } from './InstallGuide'
import { TabBar } from './TabBar'
import { UpdateBanner } from './UpdateBanner'
import { useStorageProtection } from './useStorageProtection'

export function App() {
  const storageProtection = useStorageProtection()

  return (
    <PrintsProvider>
      <div className="flex h-dvh flex-col-reverse lg:flex-row">
        <TabBar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]">
          <UpdateBanner />
          <InstallGuide />
          <BackupReminder />
          <main className="min-h-0 flex-1 overflow-y-auto">
            <Routes>
              <Route path="/blocks" element={<BlocksPage />} />
              <Route path="/blocks/:blockId" element={<BlockEditorPage />} />
              <Route path="/blocks/:blockId/guide" element={<BlockGuidePage />} />
              <Route path="/blocks/:blockId/sew" element={<SewingPage />} />
              <Route path="/applique" element={<AppliquePage />} />
              <Route path="/applique/:designId" element={<DesignEditorPage />} />
              <Route path="/applique/:designId/print" element={<DesignPrintPage />} />
              <Route path="/quilts" element={<QuiltsPage />} />
              <Route path="/quilts/:quiltId" element={<QuiltEditorPage />} />
              <Route path="/quilts/:quiltId/guide" element={<QuiltGuidePage />} />
              <Route path="/fabric" element={<FabricPage />} />
              <Route
                path="/settings"
                element={<SettingsPage storageProtection={storageProtection} />}
              />
              <Route path="*" element={<Navigate to="/blocks" replace />} />
            </Routes>
          </main>
        </div>
        <ToastArea />
      </div>
    </PrintsProvider>
  )
}
