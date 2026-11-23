import { Button, type ButtonProps, Flex, Group, TextInput, Text, Tooltip } from "@mantine/core";
import { useDisclosure, useHotkeys, useMediaQuery } from "@mantine/hooks";
import { Upload, Dna, Undo2, Redo2 } from "lucide-react";
import { useState } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { createPortal } from "react-dom";

import { buildCsv, exportOxdna, buildProjectFile } from "@/backend/export";
import { setProjectName } from "@/backend/project";
import { ErrorModal } from "@/components/ErrorModal/ErrorModal";
import { TimeAgoWrapped } from "@/components/TimeAgoWrapped/TimeAgoWrapped";
import {
  useProject,
  useShallowProjectStore,
  type PersistenceState,
} from "@/stores/persistentProjectStore";
import { useHistoryDescription, useProjectHistory } from "@/stores/projectHistoryStore";

import { ExportMenu } from "./ExportMenu";
import type { ExportType } from "./ExportMenu";
import { SequenceModal } from "./SequenceModal";

type CompactButtonProps = ButtonProps &
  ComponentPropsWithoutRef<"button"> & {
    icon: ReactNode;
    label: string;
    compact: boolean;
  };

function CompactButton({ icon, label, compact, ...props }: CompactButtonProps) {
  return (
    <Button {...props} leftSection={compact ? undefined : icon} aria-label={label}>
      {compact ? icon : label}
    </Button>
  );
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], {
    type: `${mimeType};charset=utf-8`,
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TopBar() {
  const hideLabels = useMediaQuery("(max-width: 1200px)") ?? false;
  const hideSaveStatus = useMediaQuery("(max-width: 950px)") ?? false;
  const project = useProject((state) => state.project);
  const lastSaved = useProject((state) => state.savedEditTimestamp);
  const persState = useProject((state) => state.persistenceState);
  const projectName = useProject((state) => state.project.name);
  const projectStore = useShallowProjectStore();
  const history = useProjectHistory();
  const undoDescription = useHistoryDescription("undo");
  const redoDescription = useHistoryDescription("redo");
  const [exportError, setExportError] = useState<string | null>(null);

  useHotkeys([
    ["mod+z", history.undo],
    ["mod+y", history.redo],
    ["mod+shift+z", history.redo],
  ]);

  const handleInputBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const value = event.currentTarget.value;
    setProjectName(projectStore, value);
  };

  const [sequenceOpened, { open: openSequence, close: closeSequence }] = useDisclosure(false);

  const handleExport = (type: ExportType) => {
    try {
      if (type === "csv") {
        const csv = buildCsv(project.design);
        const filename = project.name.replace(/\.json$/i, "") + ".csv";
        const csvText = "text/csv";

        downloadFile(csv, filename, csvText);
      }

      if (type === "project") {
        const projectJson = buildProjectFile(project);
        const jsonText = "application/json";
        const filename = project.name.replace(/\.json$/i, "") + ".json";

        downloadFile(projectJson, filename, jsonText);
      }

      if (type === "oxdna" || type === "oxview") {
        const oxFiles = exportOxdna(project.design);
        if (type === "oxdna") {
          // .top + .dat
          const plainText = "text/plain";
          const filenameTop = project.name.replace(/\.json$/i, "") + ".top";
          const filenameDat = project.name.replace(/\.json$/i, "") + ".dat";

          downloadFile(oxFiles.top, filenameTop, plainText);
          downloadFile(oxFiles.dat, filenameDat, plainText);
        }

        if (type === "oxview") {
          // oxview
          const jsonText = "application/json";
          const filename = project.name.replace(/\.json$/i, "") + ".oxview";

          downloadFile(oxFiles.oxview, filename, jsonText);
        }
      }
    } catch (e) {
      console.error("Export failed:", e);
      setExportError(
        e instanceof Error ? e.message : "An unexpected error occurred during export.",
      );
    }
  };

  const barContent = (
    <Flex
      align="center"
      justify="space-between"
      gap="md"
      wrap="nowrap"
      w="100%"
      className="min-w-0"
    >
      <Group gap="xs" wrap="nowrap" justify="center" className="min-w-0 flex-auto">
        <TextInput
          placeholder="ProjectName"
          variant="filled"
          w={200}
          className="min-w-[100px] shrink"
          defaultValue={projectName}
          onBlur={handleInputBlur}
          key={projectName}
        />

        {!hideSaveStatus && <SaveStatus state={persState} lastSaved={lastSaved} />}
      </Group>

      <Group gap="xs" wrap="nowrap" className="shrink-0">
        <Tooltip
          label={undoDescription === undefined ? "Nothing to undo" : `Undo ${undoDescription}`}
        >
          <CompactButton
            variant="default"
            icon={<Undo2 size={14} />}
            size="sm"
            label="Undo"
            px="xs"
            compact={hideLabels}
            disabled={undoDescription === undefined}
            onClick={history.undo}
          />
        </Tooltip>

        <Tooltip
          label={redoDescription === undefined ? "Nothing to redo" : `Redo ${redoDescription}`}
        >
          <CompactButton
            variant="default"
            icon={<Redo2 size={14} />}
            label="Redo"
            size="sm"
            px="xs"
            compact={hideLabels}
            disabled={redoDescription === undefined}
            onClick={history.redo}
          />
        </Tooltip>

        <Tooltip label="Assign a scaffold sequence">
          <CompactButton
            variant="filled"
            className="px-2 py-2"
            size="sm"
            px="xs"
            icon={<Dna size={14} />}
            label="Sequence"
            compact={hideLabels}
            onClick={openSequence}
          />
        </Tooltip>

        <Tooltip
          label="Download as CSV, oxDNA, oxView or a project backup"
          openDelay={0}
          position="top"
        >
          <span style={{ display: "inline-flex" }}>
            <ExportMenu onExport={handleExport}>
              <CompactButton
                id="export-button"
                variant="filled"
                size="sm"
                px="xs"
                className="px-2 py-2"
                icon={<Upload size={14} />}
                label="Export"
                compact={hideLabels}
              />
            </ExportMenu>
          </span>
        </Tooltip>
      </Group>
    </Flex>
  );

  const navbarSlot =
    typeof document !== "undefined" ? document.getElementById("workspace-topbar-slot") : null;

  return (
    <>
      <ErrorModal
        opened={exportError !== null}
        onClose={() => setExportError(null)}
        title={"Export Failed"}
        message={exportError ?? ""}
      />
      <SequenceModal opened={sequenceOpened} onClose={closeSequence} />

      {navbarSlot ? createPortal(barContent, navbarSlot) : barContent}
    </>
  );
}

export function SaveStatus({ state, lastSaved }: { state: PersistenceState; lastSaved: Date }) {
  return (
    <Text fz="xs" c={state !== "failed" ? "gray" : "red"} className="font-[450]">
      {makeSaveStatus(state, lastSaved)}
    </Text>
  );
}

function makeSaveStatus(persState: PersistenceState, lastSaved: Date): ReactNode {
  if (persState === "saved") {
    return (
      <>
        Saved (last edited <TimeAgoWrapped date={lastSaved} />)
      </>
    );
  }
  if (persState === "saving") {
    return <>Saving...</>;
  }
  return (
    <>
      Failed to save! (last saved <TimeAgoWrapped date={lastSaved} />)
    </>
  );
}
