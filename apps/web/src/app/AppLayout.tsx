import { useEffect, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { BottomDrawer } from '@/components/layout/BottomDrawer';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { ShortcutsModal } from '@/components/layout/ShortcutsModal';
import { SidebarExplorer } from '@/components/layout/SidebarExplorer';
import { StatusBar } from '@/components/layout/StatusBar';
import { TopHeader } from '@/components/layout/TopHeader';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AuthModal } from '@/features/auth/AuthModal';
import { ShareModal } from '@/features/collaboration/ShareModal';
import { SmartSeederModal } from '@/features/data-seeder/SmartSeederModal';
import { ImportModal } from '@/features/erd/ImportModal';
import { ExportModal } from '@/features/exporter/ExportModal';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { VersionsModal } from '@/features/versions/VersionsModal';
import { MainWorkspace } from '@/features/workspace/MainWorkspace';
import { useUiStore } from '@/stores/useUiStore';

export function AppLayout() {
  const isSidebarOpen = useUiStore((s) => s.isSidebarOpen);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const isBottomPanelOpen = useUiStore((s) => s.isBottomPanelOpen);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--tl-bg)] text-[var(--tl-text)]">
      <TopHeader />

      <div className="relative flex-1 min-h-0 flex flex-col">
        {isMobile ? (
          <>
            {/* Mobile Slide-Over Schema Sidebar Drawer */}
            {isSidebarOpen && (
              <div className="fixed inset-0 z-40 flex md:hidden">
                <div
                  className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
                  onClick={toggleSidebar}
                  aria-hidden="true"
                />
                <div className="relative z-10 flex h-full w-[82vw] max-w-[300px] flex-col bg-[var(--tl-bg-panel)] shadow-2xl">
                  <SidebarExplorer />
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 flex flex-col">
              <MainWorkspace />
            </div>

            {isBottomPanelOpen && (
              <div className="h-[40dvh] shrink-0 border-t border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)]">
                <BottomDrawer />
              </div>
            )}
          </>
        ) : (
          <PanelGroup direction="horizontal" autoSaveId="tupleloom-main-horizontal">
            {isSidebarOpen && (
              <>
                <Panel defaultSize={20} minSize={14} maxSize={34} order={1} id="sidebar">
                  <SidebarExplorer />
                </Panel>
                <PanelResizeHandle className="w-1 bg-[var(--tl-border)] hover:bg-[var(--tl-accent)] transition-colors cursor-col-resize" />
              </>
            )}

            <Panel order={2} id="workspace" minSize={40}>
              <PanelGroup direction="vertical" autoSaveId="tupleloom-main-vertical">
                <Panel defaultSize={isBottomPanelOpen ? 76 : 100} minSize={35} order={1} id="canvas">
                  <MainWorkspace />
                </Panel>

                {isBottomPanelOpen && (
                  <>
                    <PanelResizeHandle className="h-1 bg-[var(--tl-border)] hover:bg-[var(--tl-accent)] transition-colors cursor-row-resize" />
                    <Panel defaultSize={24} minSize={12} maxSize={55} order={2} id="bottom-drawer">
                      <BottomDrawer />
                    </Panel>
                  </>
                )}
              </PanelGroup>
            </Panel>
          </PanelGroup>
        )}
      </div>

      <StatusBar />

      {/* Global Overlays */}
      <CommandPalette />
      <SettingsModal />
      <ShortcutsModal />
      <AuthModal />
      <ShareModal />
      <ImportModal />
      <SmartSeederModal />
      <ExportModal />
      <VersionsModal />
      <ToastContainer />
    </div>
  );
}
