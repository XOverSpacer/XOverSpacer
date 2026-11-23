import {
  Alert,
  Button,
  Modal,
  Group,
  Radio,
  Textarea,
  NumberInput,
  Select,
  Text,
} from "@mantine/core";
import { useState } from "react";

import type { Design, Strand } from "@/backend/dna";
import { PREDEFINED_SEQUENCE } from "@/backend/dna/sequence/predefined";
import {
  createScaffoldSeq,
  getScaffoldFillLength,
  getScaffoldLength,
  countUnpairedStapleBases,
} from "@/backend/dna/sequence/sequenceValidation";
import { setScaffoldSequence } from "@/backend/project";
import { useShallowProjectStore } from "@/stores/persistentProjectStore";

const PREDEFINED_NAMES = Object.keys(PREDEFINED_SEQUENCE);

interface SequenceModalProps {
  opened: boolean;
  onClose: () => void;
}

export function SequenceModal({ opened, onClose }: SequenceModalProps) {
  const projectStore = useShallowProjectStore();
  const design = projectStore.store.getState().project.design;
  const scaffolds = design.strands.filter((strand) => strand.type === "scaffold");
  const [source, setSource] = useState("predefined");
  const [predefinedName, setPredefinedName] = useState(PREDEFINED_NAMES[0]);
  const [customSequence, setCustomSequence] = useState("");
  const [startingPoint, setStartingPoint] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [scaffoldId, setScaffoldId] = useState<number | null>(null);
  // staple bases the chosen sequence leaves unpaired because of N spacers, once the user has been warned
  const [unpaired, setUnpaired] = useState<number | null>(null);

  const chosenScaffoldId = scaffoldId ?? scaffolds[0]?.id;

  const handleClose = () => {
    setError(null);
    setUnpaired(null);
    onClose();
  };

  // the warning only holds for the inputs it was worked out from
  const clearMessages = () => {
    setError(null);
    setUnpaired(null);
  };

  const handleAssign = () => {
    if (chosenScaffoldId === undefined) {
      setError("This design has no scaffold strand");
      return;
    }

    const sequence = source === "predefined" ? PREDEFINED_SEQUENCE[predefinedName] : customSequence;

    try {
      // warn once before assigning a sequence that N spacers use up before the scaffold
      // has reached all of its staples
      const scaffold = scaffolds.find((strand) => strand.id === chosenScaffoldId);
      if (unpaired === null && scaffold !== undefined) {
        const candidate = createScaffoldSeq(sequence, startingPoint, design, chosenScaffoldId);
        const missing = countUnpairedStapleBases(design, scaffold, candidate);
        if (missing > 0) {
          setError(null);
          setUnpaired(missing);
          return;
        }
      }

      setScaffoldSequence(projectStore, chosenScaffoldId, sequence, startingPoint);
      handleClose();
    } catch (e) {
      setUnpaired(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <Text fw={700} size="xl">
          Assign Scaffold Sequence
        </Text>
      }
      size="lg"
    >
      {/* only needed when the design has more than one scaffold */}
      {scaffolds.length > 1 && (
        <Select
          mb="md"
          label="Scaffold strand"
          data={scaffolds.map((scaffold) => ({
            value: String(scaffold.id),
            label: scaffoldLabel(design, scaffold),
          }))}
          value={chosenScaffoldId === undefined ? null : String(chosenScaffoldId)}
          onChange={(value) => {
            if (value !== null) {
              setScaffoldId(Number(value));
              clearMessages();
            }
          }}
          allowDeselect={false}
        />
      )}

      <Radio.Group
        value={source}
        onChange={(value) => {
          setSource(value);
          clearMessages();
        }}
        label="Sequence source"
      >
        <Group mt="xs">
          <Radio value="predefined" label="Predefined" />
          <Radio value="custom" label="Custom" />
        </Group>
      </Radio.Group>

      {source === "predefined" && (
        <Select
          mt="md"
          label="Predefined sequence"
          data={PREDEFINED_NAMES}
          value={predefinedName}
          onChange={(value) => {
            if (value !== null) {
              setPredefinedName(value);
              clearMessages();
            }
          }}
          allowDeselect={false}
        />
      )}

      {source === "custom" && (
        <Textarea
          mt="md"
          label="Custom sequence"
          placeholder="Paste DNA sequence here"
          minRows={6}
          value={customSequence}
          onChange={(event) => {
            setCustomSequence(event.currentTarget.value);
            clearMessages();
          }}
        />
      )}

      <NumberInput
        mt="md"
        label="Starting point"
        value={startingPoint}
        onChange={(value) => setStartingPoint(typeof value === "number" ? value : 0)}
        min={0}
        allowDecimal={false}
      />

      {unpaired !== null && (
        <Alert mt="md" variant="light" color="yellow" title="Not enough unpaired scaffold">
          The scaffold spacers use up this sequence before the scaffold reaches the end of its
          route. Scaffold that has already been base-paired will be removed from the 3' end, leaving{" "}
          {unpaired} staple {unpaired === 1 ? "nucleotide" : "nucleotides"} unpaired.
        </Alert>
      )}

      {error !== null && (
        <Text mt="md" c="red" size="sm">
          {error}
        </Text>
      )}

      <Group justify="flex-end" mt="xl">
        <Button variant="default" onClick={handleClose}>
          Cancel
        </Button>
        <Button onClick={handleAssign}>{unpaired === null ? "Assign" : "Assign anyway"}</Button>
      </Group>
    </Modal>
  );
}

function scaffoldLabel(design: Design, scaffold: Strand): string {
  const first = scaffold.domains[0];
  const start = first.forward ? first.start : first.end;
  const length = getScaffoldLength(design, scaffold.id);

  const fill = getScaffoldFillLength(design, scaffold.id);
  const spacers = fill > 0 ? ` (+${fill} nt for spacers)` : "";
  return `Scaffold ${scaffold.id}: starts at ${first.helixId}[${start}], requires ${length} nt to assign${spacers}`;
}
