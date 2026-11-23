import { Box, Center, Flex, Loader, Paper, Text } from "@mantine/core";
import { getHotkeyHandler, useHotkeys } from "@mantine/hooks";
import { AppWindow, FileQuestionMark } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "wouter";

import { CentreColumn } from "@/components/CentreColumn/CentreColumn";
import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";
// 3D layer settings and controls.
import {
  ThreeDOpacity,
  type OpacitySettings,
  type LayerVisibility,
} from "@/features/Workspace/ThreeDOpacity/ThreeDOpacity";
import { useLayerSettings } from "@/features/Workspace/ThreeDOpacity/useLayerSettings";
import type { ThreeDViewHandle } from "@/features/Workspace/ThreeDView/ThreeDView";
import { ThreeDViewBar } from "@/features/Workspace/ThreeDViewBar/ThreeDViewBar";
import { TopBar } from "@/features/Workspace/TopBar/TopBar";
import { TwoDView } from "@/features/Workspace/TwoDView/TwoDView";
import { ViewSplitter } from "@/features/Workspace/ViewSplitter/ViewSplitter";
import { WorkspaceErrorBoundary } from "@/features/Workspace/WorkspaceErrorBoundary/WorkspaceErrorBoundary";
import { XOverSlicesSelector } from "@/features/Workspace/XOverSlices/XOverSlices";
import { openProject, useEphemeralStore } from "@/stores/ephemeralStore";
import {
  openProjectStore,
  ProjectContext,
  ProjectInUseError,
  useProject,
} from "@/stores/persistentProjectStore";

// lazy load three.js
const ThreeDView = lazy(() =>
  import("@/features/Workspace/ThreeDView/ThreeDView").then((m) => ({ default: m.ThreeDView })),
);

export function WorkspacePage({ projectId }: { projectId?: string }) {
  const project = useEphemeralStore((state) => {
    const current = state.currentProject;
    return current?.store.getState().projectId === projectId ? current : undefined;
  });
  const pendingProjectId = useRef<string | undefined>(undefined);
  const [openError, setOpenError] = useState<{ projectId: string; inUse: boolean } | null>(null);

  useEffect(() => {
    if (projectId === undefined || project !== undefined) {
      return undefined;
    }

    let cancelled = false;
    pendingProjectId.current = projectId;
    void openProjectStore(projectId)
      .then((store) => {
        const previous = useEphemeralStore.getState().currentProject;
        if (cancelled) {
          if (pendingProjectId.current !== projectId && previous !== store) void store.close();
          return;
        }
        if (store.isClosed()) {
          return;
        }

        setOpenError(null);
        openProject(store);
        if (previous !== store) {
          void previous?.close();
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        const inUse = error instanceof ProjectInUseError;
        if (!inUse) {
          console.error("Error loading project:", error);
        }
        setOpenError({ projectId, inUse });
      });

    return () => {
      cancelled = true;
      pendingProjectId.current = undefined;
    };
  }, [projectId, project]);

  if (projectId === undefined) return null;
  if (project === undefined && openError?.projectId === projectId) {
    return (
      <CentreColumn>
        <Paper shadow="xs" radius="lg" p="lg" bg="white" mx="lg" withBorder>
          <SubSectionTitleRow
            title={
              openError.inUse
                ? "This project is already open in another tab"
                : "Failed to Open Project"
            }
            icon={openError.inUse ? AppWindow : FileQuestionMark}
          />
          <Text c="dimmed" mb="md" ml="sm">
            {openError.inUse ? (
              <>
                Close the other tab, then reload this page to try again. Click{" "}
                <Link href="/" className="text-primary-700">
                  Here
                </Link>{" "}
                to select a different project.
              </>
            ) : (
              <>
                This project could not be loaded. Return to the{" "}
                <Link href="/" className="text-primary-700">
                  Home Page
                </Link>{" "}
                to import or select a project.
              </>
            )}
          </Text>
        </Paper>
      </CentreColumn>
    );
  } else if (project === undefined) {
    return (
      <Center className="pointer-events-none absolute inset-0 h-dvh w-dvw">
        <Loader className="transition-all delay-750 duration-1000 ease-out starting:opacity-0" />
      </Center>
    );
  } else {
    return (
      <ProjectContext.Provider key={projectId} value={project}>
        <WorkspaceErrorBoundary>
          <ActiveWorkspacePage />
        </WorkspaceErrorBoundary>
      </ProjectContext.Provider>
    );
  }
}

export function ActiveWorkspacePage() {
  const projectName = useProject((state) => state.project.name);

  useEffect(() => {
    document.title = projectName + " | X-OverSpacer";
    return () => {
      document.title = "X-OverSpacer";
    };
  }, [projectName]);

  const [fullScreen, setFullScreen] = useState(false);

  // manage 3d layer setting
  const { opacity, visible, renderedOpacity, handleOpacityChange, handleVisibilityChange } =
    useLayerSettings();

  const toggleFullScreen = () => setFullScreen((v) => !v);

  // Doesn't trigger when user is editing content (eg project title)
  useHotkeys([
    ["escape", () => setFullScreen(false)],
    ["shift+f", toggleFullScreen],
  ]);

  return (
    <>
      <TopBar />

      {/*
        has workspace-page so that css will match the the root of this page and fill the full
        height for this section
      */}
      <Flex direction="row" mx="lg" mb="lg" gap="lg" className="workspace-page min-h-0 flex-1">
        {!fullScreen && (
          <ControlsColumn
            opacity={opacity}
            visible={visible}
            onOpacityChange={handleOpacityChange}
            onVisibilityChange={handleVisibilityChange}
          />
        )}
        <ViewSplitter
          fullScreen={fullScreen}
          threeDCol={
            <ThreeDColumn
              fullScreen={fullScreen}
              toggleFullScreen={toggleFullScreen}
              opacity={renderedOpacity}
            />
          }
          twoDCol={<SliceColumn />}
        />
      </Flex>
    </>
  );
}

// left column
// contains components:
//    - viewmode
//    - xoverslices
function ControlsColumn({
  opacity,
  visible,
  onOpacityChange,
  onVisibilityChange,
}: {
  opacity: OpacitySettings;
  visible: LayerVisibility;
  onOpacityChange: (key: keyof OpacitySettings, value: number) => void;
  onVisibilityChange: (key: keyof OpacitySettings, visible: boolean) => void;
}) {
  return (
    <Flex direction="column" w={250} gap="lg" className="shrink-0 select-none">
      <ThreeDOpacity
        opacity={opacity}
        visible={visible}
        onChange={onOpacityChange}
        onVisibilityChange={onVisibilityChange}
      />
      <XOverSlicesSelector />
    </Flex>
  );
}

//
function ThreeDColumn({
  fullScreen,
  toggleFullScreen,
  opacity,
}: {
  fullScreen: boolean;
  toggleFullScreen: () => void;
  opacity: OpacitySettings;
}) {
  const viewRef = useRef<ThreeDViewHandle>(null);
  const [isOrtho, setIsOrtho] = useState(false);
  const spacerHeatmap = useEphemeralStore((s) => s.stapleSpacerHeatmap);

  return (
    <Flex
      direction="column"
      flex={1}
      miw={475}
      bg="white"

      className={
        "min-h-0 overflow-hidden rounded-lg border border-gray-300" +
        (fullScreen
          ? " absolute inset-0 z-50 m-2 short:mt-0 short:mr-0 short:ml-0 short:rounded-none"
          : "")
      }
      tabIndex={0}
      onKeyDown={(e) => {
        getHotkeyHandler([
          ["home", () => viewRef.current?.fitToScreen()],
          ["f", () => viewRef.current?.fitToScreen()],
        ])(e);
      }}
    >
      <ThreeDViewBar
        fullScreen={fullScreen}
        onToggleFullScreen={toggleFullScreen}
        onHome={() => viewRef.current?.fitToScreen()}
        onZoomIn={() => viewRef.current?.zoomIn()}
        onZoomOut={() => viewRef.current?.zoomOut()}
        isOrtho={isOrtho}
        onToggleOrtho={() => setIsOrtho(!isOrtho)}
        spacerHeatmap={spacerHeatmap}
        onToggleSpacerHeatmap={() =>
          useEphemeralStore.setState({ stapleSpacerHeatmap: !spacerHeatmap })
        }
      />
      <Flex
        className={
          "-mt-(--three-d-view-bar-overlap) min-h-0 flex-1 [--three-d-view-bar-overlap:var(--mantine-radius-lg)]" +
          (fullScreen ? " short:[--three-d-view-bar-overlap:0px]" : "")
        }
      >
        <Suspense fallback={<Loader m="auto" />}>
          <ThreeDView ref={viewRef} orthographic={isOrtho} opacity={opacity} />
        </Suspense>
      </Flex>
    </Flex>
  );
}

// right column
// contains components:
//    - 2d
//    - xoverslices
function SliceColumn() {
  // Keeps track of last scroll position so the column doesn't scroll when the
  //  user is hovering over the canvas
  const scrollTop = useRef(0);

  return (
    <Flex
      direction="column"
      className="min-h-0 w-full shrink-0 gap-lg overflow-y-auto overscroll-y-none short:gap-sm"
      style={{ scrollbarGutter: "stable" }}
      onScroll={(e) => {
        const pane = e.currentTarget;
        if (pane.matches(":has(canvas:hover)")) {
          pane.scrollTop = scrollTop.current;
        } else {
          scrollTop.current = pane.scrollTop;
        }
      }}
    >
      <Box className="rounded-lg border border-gray-300 bg-white select-none">
        <TwoDView />
      </Box>
      {/* <SelectedCrossover /> */}
    </Flex>
  );
}
