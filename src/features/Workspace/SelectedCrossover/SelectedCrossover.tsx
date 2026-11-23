import {
  Button,
  CloseButton,
  Flex,
  Group,
  Modal,
  NumberInput,
  Paper,
  Portal,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { GripHorizontal } from "lucide-react";
import {
  memo,
  useMemo,
  useState,
  type FormEvent,
  useLayoutEffect,
  useRef,
  type PointerEvent,
} from "react";

import {
  computeSlices,
  getUnpairedStapleBasesAfterSpacers,
  sliceLabel,
  visibleSlices,
  type CrossoverRef,
  type Slice,
} from "@/backend/dna";
import { setCrossoverSpacers } from "@/backend/project";
import { useEphemeralStore } from "@/stores/ephemeralStore";
import { useProject, useShallowProjectStore } from "@/stores/persistentProjectStore";

import {
  defaultSpacerHint,
  preloadSpacerInput,
  resolveSpacer,
  spacersMatch,
  type CurrentSpacer,
  type SpacerResolution,
} from "./spacerInput";

// a scaffold change the user has to confirm before it is applied
export type PendingConfirm =
  | { kind: "extend"; length: number } // typed bases are inserted, so the scaffold gets longer
  | { kind: "unpaired"; bases: number }; // N spacers pull the scaffold off staples at its 3' end

const PANE_MARGIN = 8;
const PANE_Z_INDEX = 150;

export const SelectedCrossover = memo(function SelectedCrossover() {
  const projectStore = useShallowProjectStore();
  const selected = useSelectedSlices();
  const refs = useMemo(() => selected.flatMap((slice) => slice.crossovers), [selected]);
  const currentSpacers = useCurrentSpacers(refs);

  // field follows when the selection or its stored spacers change
  const preload = useMemo(() => preloadSpacerInput(currentSpacers), [currentSpacers]);
  const selectionKey = useMemo(
    () =>
      `${refs.map((r) => r.crossoverId).join(",")}|${currentSpacers.map((c) => c.spacer.join("")).join(",")}`,
    [refs, currentSpacers],
  );

  const [count, setCount] = useState<number | string>(preload.count);
  const [sequence, setSequence] = useState(preload.sequence);
  const [syncedKey, setSyncedKey] = useState(selectionKey);
  if (selectionKey !== syncedKey) {
    setSyncedKey(selectionKey);
    setCount(preload.count);
    setSequence(preload.sequence);
  }

  const [pending, setPending] = useState<PendingConfirm | null>(null);
  // what the spacer will be if no sequence is typed - N's on scaffold, T's on staples
  const strandTypes = useMemo(() => currentSpacers.map((c) => c.strandType), [currentSpacers]);
  const defaultHint = defaultSpacerHint(strandTypes, count);

  const resolved = useMemo(() => resolveSpacer(sequence, count), [sequence, count]);
  // nothing to do when every selected crossover already carries the entered spacer
  const unchanged = resolved.ok && spacersMatch(currentSpacers, resolved.spacer);
  const canSubmit = refs.length > 0 && resolved.ok && !unchanged;

  const [opened, setOpened] = useState(false);
  const [panePosition, setPaneTopLeftCorner] = useState<{ left: number; top: number } | null>(null);
  const [width, setWidth] = useState(320);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [currPane, setPaneEl] = useState<HTMLDivElement | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null);

  // Autosize floating pane width to match 2D view pane sizing
  const open = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) setWidth(rect.width);
    setPaneTopLeftCorner(null);
    setOpened(true);
  };

  const close = () => {
    setOpened(false);
    setPaneTopLeftCorner(null);
  };

  useLayoutEffect(() => {
    // only run when a new floating pane instance is opened to do initial placement
    if (!opened || panePosition || !currPane) return;

    const button = buttonRef.current?.getBoundingClientRect();
    if (!button) return;

    const pane = currPane.getBoundingClientRect();

    setPaneTopLeftCorner(
      clampToViewport(button.left, button.top - pane.height - PANE_MARGIN, pane),
    );
  }, [opened, panePosition, currPane]);

  const onDragStart = (e: PointerEvent<HTMLDivElement>) => {
    if (!panePosition) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOffset.current = { dx: e.clientX - panePosition.left, dy: e.clientY - panePosition.top };
  };

  const onDragMove = (e: PointerEvent<HTMLDivElement>) => {
    const offset = dragOffset.current;
    if (!offset || !currPane) return;

    const pane = currPane.getBoundingClientRect();
    setPaneTopLeftCorner(clampToViewport(e.clientX - offset.dx, e.clientY - offset.dy, pane));
  };

  const onDragEnd = () => {
    dragOffset.current = null;
  };

  const apply = () => {
    setPending(null);
    if (!canSubmit) return;
    setCrossoverSpacers(projectStore, refs, resolved.spacer);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;

    // scaffolds have a fixed sequence, so changes that break from it need confirming first
    if (strandTypes.includes("scaffold") && resolved.length > 0) {
      if (resolved.fromSequence) {
        setPending({ kind: "extend", length: resolved.length });
        return;
      }

      // N spacers use up scaffold. Spare sequence and unpaired scaffold at the 3' end go first,
      // so only ask once this change takes scaffold away from under a staple
      if (!useEphemeralStore.getState().hideUnpairedStapleWarning) {
        const design = projectStore.store.getState().project.design;
        const unpaired = getUnpairedStapleBasesAfterSpacers(design, refs, resolved.spacer);
        if (unpaired.after > unpaired.before) {
          setPending({ kind: "unpaired", bases: unpaired.after });
          return;
        }
      }
    }

    apply();
  };

  return (
    <Flex direction="column" gap="sm">
      <DisplaySelectedCrossovers slices={selected} />

      <Button
        ref={buttonRef}
        fullWidth
        type="button"
        disabled={opened || refs.length === 0}
        onClick={open}
      >
        Edit spacers
      </Button>

      {opened && (
        <Portal>
          <Paper
            ref={setPaneEl}
            shadow="xl"
            tabIndex={-1}
            withBorder
            radius="md"
            className={panePosition ? "origin-bottom motion-safe:animate-pop" : undefined}
            onKeyDown={(e) => e.key === "Escape" && close()}
            style={{
              position: "fixed",
              left: panePosition?.left ?? 0,
              top: panePosition?.top ?? 0,
              width,
              zIndex: PANE_Z_INDEX,
              // hidden for the one frame before it has been measured and placed
              opacity: panePosition ? undefined : 0,
              // making sure its resizable from bottom right corner
              resize: "both",
              overflow: "hidden", // `resize` only works when overflow isn't visible
              minWidth: 260,
              minHeight: 250,
              maxWidth: "calc(100vw - 16px)",
              maxHeight: "calc(100dvh - 16px)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* drag handle */}
            <Group
              justify="flex-end"
              wrap="nowrap"
              px="sm"
              py={6}
              onPointerDown={onDragStart}
              onPointerMove={onDragMove}
              onPointerUp={onDragEnd}
              onPointerCancel={onDragEnd}
              style={{
                position: "relative",
                cursor: "grab",
                touchAction: "none",
                userSelect: "none",
                borderBottom: "1px solid var(--mantine-color-gray-3)",
              }}
            >
              <GripHorizontal
                aria-hidden
                size={16}
                color="var(--mantine-color-gray-5)"
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  pointerEvents: "none",
                }}
              />
              <CloseButton
                size="sm"
                aria-label="Close spacer pane"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={close}
              />
            </Group>

            <SpacerForm
              autoFocusCount
              count={count}
              sequence={sequence}
              hint={defaultHint}
              resolved={resolved}
              canSubmit={canSubmit}
              onCountChange={setCount}
              onSequenceChange={setSequence}
              onSubmit={submit}
            />
          </Paper>
        </Portal>
      )}

      <ScaffoldConfirmModal
        pending={pending}
        onCancel={() => setPending(null)}
        onConfirm={apply}
        onConfirmAndHide={() => {
          useEphemeralStore.setState({ hideUnpairedStapleWarning: true });
          apply();
        }}
      />
    </Flex>
  );
});

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function clampToViewport(left: number, top: number, pane: DOMRect) {
  const rightBound = window.innerWidth - pane.width - PANE_MARGIN;
  const bottomBound = window.innerHeight - pane.height - PANE_MARGIN;

  return {
    left: clamp(left, PANE_MARGIN, rightBound),
    top: clamp(top, PANE_MARGIN, bottomBound),
  };
}

export function ScaffoldConfirmModal({
  pending,
  onCancel,
  onConfirm,
  onConfirmAndHide,
}: {
  pending: PendingConfirm | null;
  onCancel: () => void;
  onConfirm: () => void;
  // confirm, and stop showing the unpaired staple warning until the project is reopened
  onConfirmAndHide: () => void;
}) {
  const [shown, setShown] = useState(pending);
  if (pending !== null && pending !== shown) {
    setShown(pending);
  }
  const whileOpen = (action: () => void) => () => {
    if (pending !== null) action();
  };

  return (
    <Modal
      opened={pending !== null}
      onClose={onCancel}
      title={
        <Text fw={700} size="lg">
          {shown?.kind === "unpaired" ? "Not enough unpaired scaffold" : "Extend the scaffold?"}
        </Text>
      }
    >
      {shown?.kind === "extend" && (
        <Text>
          Your selection includes a custom sequence for scaffold crossovers. Your scaffold may no
          longer match a standard scaffold sequence. <br />
          <br />
          To keep the scaffold sequence, enter only a spacer count.
        </Text>
      )}
      {shown?.kind === "unpaired" && (
        <Text>
          You don't have enough unpaired scaffold at the 3' end to accommodate this spacer. <br />
          <br />
          Would you like to remove scaffold from the 3' end that has already been base-paired? This
          will leave {shown.bases} staple {shown.bases === 1 ? "nucleotide" : "nucleotides"}{" "}
          unpaired.
        </Text>
      )}
      {shown?.kind === "extend" && (
        <Group justify="flex-end" mt="xl">
          <Button variant="default" onClick={whileOpen(onCancel)}>
            Cancel
          </Button>
          <Button onClick={whileOpen(onConfirm)}>Extend scaffold</Button>
        </Group>
      )}
      {/* three answers are too wide for one row, so they stack */}
      {shown?.kind === "unpaired" && (
        <Stack gap="xs" mt="xl">
          <Button variant="default" onClick={whileOpen(onCancel)}>
            No, don't add this spacer
          </Button>
          <Button onClick={whileOpen(onConfirm)}>Yes, add the spacer</Button>
          <Button variant="light" onClick={whileOpen(onConfirmAndHide)}>
            Yes, add the spacer and turn off this notification
          </Button>
        </Stack>
      )}
    </Modal>
  );
}

// the selected crossovers grouped into their slices, for the orientations and strand types
// currently shown
// each slice only carries the crossovers that are selected; slices with none are dropped
function useSelectedSlices(): Slice[] {
  const design = useProject((state) => state.project.design);
  const orientations = useEphemeralStore((s) => s.visibleSliceOrientations);
  const strandTypes = useEphemeralStore((s) => s.visibleStrandTypes);
  const selectedCrossovers = useEphemeralStore((s) => s.selectedCrossovers);

  const slices = useMemo(() => computeSlices(design), [design]);

  return useMemo(
    () =>
      visibleSlices(slices, orientations, strandTypes)
        .map((slice) => ({
          ...slice,
          crossovers: slice.crossovers.filter((c) => selectedCrossovers.has(c.crossoverId)),
        }))
        .filter((slice) => slice.crossovers.length > 0),
    [slices, orientations, strandTypes, selectedCrossovers],
  );
}

function useCurrentSpacers(refs: CrossoverRef[]): CurrentSpacer[] {
  const strands = useProject((state) => state.project.design.strands);
  const strandsById = useMemo(
    () =>
      new Map(
        strands.map((strand) => [
          strand.id,
          {
            strand,
            crossovers: new Map(strand.crossovers.map((c) => [c.crossoverId, c])),
          },
        ]),
      ),
    [strands],
  );

  return useMemo(
    () =>
      refs.flatMap(({ strandId, crossoverId }) => {
        const entry = strandsById.get(strandId);
        const strand = entry?.strand;
        const crossover = entry?.crossovers.get(crossoverId);
        if (strand === undefined || crossover === undefined) return [];
        return [{ strandType: strand.type, spacer: crossover.spacer }];
      }),
    [strandsById, refs],
  );
}

// one line per slice, e.g. "slice 15|16: 12 crossovers selected"
function describeSlices(slices: Slice[]): string {
  return slices
    .map((slice) => {
      const n = slice.crossovers.length;
      return `slice ${sliceLabel(slice.index)}: ${n} ${n === 1 ? "crossover" : "crossovers"} selected`;
    })
    .join("\n");
}

export function DisplaySelectedCrossovers({ slices }: { slices: Slice[] }) {
  return (
    <Textarea
      size="md"
      placeholder="no crossovers selected"
      value={describeSlices(slices)}
      readOnly
      autosize
      minRows={1}
      maxRows={6}
      ff="monospace"
      styles={{
        input: {
          backgroundColor: "#f0f0f0",
          lineHeight: 1.3,
          paddingTop: "12px",
          paddingBottom: "8px",
          minHeight: "unset",
        },
      }}
    />
  );
}

export function SpacerForm({
  autoFocusCount = false,
  count,
  sequence,
  hint,
  resolved,
  canSubmit,
  onCountChange,
  onSequenceChange,
  onSubmit,
}: {
  autoFocusCount?: boolean;
  count: number | string;
  sequence: string;
  hint: string;
  resolved: SpacerResolution;
  canSubmit: boolean;
  onCountChange: (count: number | string) => void;
  onSequenceChange: (sequence: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const fromSequence = resolved.ok && resolved.fromSequence;

  return (
    <form onSubmit={onSubmit} style={{ flex: 1, minHeight: 0, display: "flex" }}>
      <Flex direction="column" gap="xs" p="sm" style={{ flex: 1, minHeight: 0 }}>
        <NumberInput
          size="sm"
          label="Spacer count"
          placeholder="Enter the spacer count here"
          autoFocus={autoFocusCount}
          min={0}
          max={9999}
          clampBehavior="strict"
          allowDecimal={false}
          allowNegative={false}
          value={fromSequence ? resolved.length : count}
          onChange={onCountChange}
          disabled={fromSequence}
        />
        <Textarea
          size="sm"
          label="Spacer sequence"
          placeholder={hint}
          value={sequence}
          onChange={(e) => {
            onSequenceChange(e.currentTarget.value.toUpperCase());
            onCountChange(0);
          }}
          error={resolved.ok ? undefined : resolved.error}
          spellCheck={false}
          styles={{
            root: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
            wrapper: { flex: 1, minHeight: 0 },
            input: { height: "100%", minHeight: 60 },
          }}
        />
        <Button fullWidth type="submit" disabled={!canSubmit}>
          Set spacers
        </Button>
      </Flex>
    </form>
  );
}
