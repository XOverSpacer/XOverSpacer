import { Flex, Paper, Text, Modal, Radio, Group, Button } from "@mantine/core";
import { Dropzone, type FileRejection, type FileWithPath } from "@mantine/dropzone";
import { Upload, X, BookOpen, Library, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";

import type { Lattice } from "@/backend/dna";
import { ImportError, LatticeImportError } from "@/backend/fileFormats";
import { importProject } from "@/backend/project";
import { CentreColumn } from "@/components/CentreColumn/CentreColumn";
import { ErrorModal } from "@/components/ErrorModal/ErrorModal";
import { Logo } from "@/components/Logo/Logo";
import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";
import { ProjectList } from "@/features/Project/ProjectList";

export function HomePage() {
  const [dropzoneLoading, setDropzoneLoading] = useState(false);
  const [_location, navigate] = useLocation();
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ text: string; fileName: string } | null>(
    null,
  );
  const [chosenLattice, setChosenLattice] = useState<Lattice | null>(null);

  useEffect(() => {
    document.title = "Home | X-OverSpacer";
  }, []);

  const handleDrop = async (files: File[]) => {
    setDropzoneLoading(true);

    try {
      const file = files[0];
      const text = await file.text();

      try {
        const projectId = await importProject(text, file.name);
        navigate(`/project/${projectId}`);
      } catch (e) {
        if (e instanceof LatticeImportError) {
          setPendingImport({ text, fileName: file.name });
          setChosenLattice(null);
          return;
        }

        throw e;
      }
    } finally {
      setDropzoneLoading(false);
    }
  };

  const closeLatticeModal = () => {
    setPendingImport(null);
    setChosenLattice(null);
  };

  const handleConfirmLattice = async () => {
    if (pendingImport === null || chosenLattice === null) {
      return;
    }

    setDropzoneLoading(true);
    try {
      const projectId = await importProject(
        pendingImport.text,
        pendingImport.fileName,
        chosenLattice,
      );
      closeLatticeModal();
      navigate(`/project/${projectId}`);
    } catch (e) {
      closeLatticeModal();
      setImportError(
        e instanceof ImportError
          ? e.message
          : "An unexpected error occurred. This is a bug, please report it!",
      );
    } finally {
      setDropzoneLoading(false);
    }
  };

  const handleFileDrop = (acceptedFiles: FileWithPath[], rejectedFiles: FileRejection[]) => {
    const totalFiles = acceptedFiles.length + rejectedFiles.length;
    if (totalFiles !== 1) {
      setImportError("Please upload only one JSON file at a time.");
      return;
    }

    if (rejectedFiles.length > 0) {
      const errors = rejectedFiles.flatMap((file) =>
        file.errors.map((error) => {
          switch (error.code) {
            case "file-invalid-type":
              return "Invalid file type. Please upload a JSON file.";
            case "file-too-large":
              return "File is too large. Please upload a smaller file.";
            case "too-many-files":
              return "Please upload only one file at a time.";
            default:
              return error.message;
          }
        }),
      );

      setImportError(
        errors.length > 0
          ? [...new Set(errors)].join("\n")
          : "The selected file could not be uploaded.",
      );
      return;
    }

    handleDrop(acceptedFiles).catch((e) => {
      console.error(`Import failed:`, e);

      if (e instanceof ImportError) {
        setImportError(e.message);
      } else {
        setImportError("An unexpected error occurred. This is a bug, please report it!");
      }
    });
  };

  return (
    <CentreColumn>
      <ErrorModal
        opened={importError !== null}
        onClose={() => setImportError(null)}
        title={"Import Failed"}
        message={importError ?? ""}
      />

      <Modal
        opened={pendingImport !== null}
        onClose={closeLatticeModal}
        title={
          <Text fw={700} size="lg">
            Select Lattice Type
          </Text>
        }
        centered
        closeOnClickOutside={!dropzoneLoading}
        closeOnEscape={!dropzoneLoading}
        withCloseButton={!dropzoneLoading}
      >
        <Text size="sm" mb="md">
          The lattice type could not be determined automatically. Please select the lattice used in
          your caDNAno design.
        </Text>

        <Radio.Group
          label="Lattice type"
          value={chosenLattice ?? ""}
          onChange={(value) => {
            if (value === "square" || value === "honeycomb") {
              setChosenLattice(value);
            }
          }}
        >
          <Group mt="xs">
            <Radio value="square" label="Square" />
            <Radio value="honeycomb" label="Honeycomb" />
          </Group>
        </Radio.Group>

        <Group justify="flex-end" mt="xl">
          <Button variant="default" disabled={dropzoneLoading} onClick={closeLatticeModal}>
            Cancel
          </Button>

          <Button
            disabled={chosenLattice === null}
            loading={dropzoneLoading}
            onClick={() => void handleConfirmLattice()}
          >
            Import
          </Button>
        </Group>
      </Modal>

      <Flex justify="center" my="xl">
        <Logo variant="colour" height={156} />
      </Flex>

      <Flex direction="row" mx="lg" gap="lg" justify="space-between" className="items-stretch">
        {/* Left Card: Import JSON */}
        <Paper
          shadow="xs"
          radius="lg"
          p="lg"
          bg="white"
          withBorder
          className="flex flex-1 flex-col"
        >
          <SubSectionTitleRow title="Import JSON" icon={Upload} />
          <Text c="dimmed" ml="sm" mb="md">
            Upload a CaDNAno .json file to open it in the workspace.
          </Text>

          <Dropzone
            loading={dropzoneLoading}
            onDrop={() => {}}
            onDropAny={handleFileDrop}
            accept={{ "application/json": [".json"] }}
            multiple={false}
            className="mt-auto flex min-h-0 items-center justify-center rounded-lg border border-dashed border-primary-300 bg-primary-50/70 px-4 py-6 hover:bg-primary-100/70 data-accept:bg-primary-100 data-accept:text-primary-700 data-reject:bg-(--dropzone-reject-bg)"
          >
            <Group align="center" justify="center" gap="sm" className="pointer-events-none">
              <Dropzone.Accept>
                <Upload size={20} className="text-green-600" />
              </Dropzone.Accept>
              <Dropzone.Reject>
                <X size={20} className="text-red-600" />
              </Dropzone.Reject>
              <Dropzone.Idle>
                <Upload size={20} className="text-gray-600" />
              </Dropzone.Idle>
              <Text size="sm" fw={500} inline>
                Drop .json file here or click to browse
              </Text>
            </Group>
          </Dropzone>
        </Paper>

        {/* Right Card: Get Started */}
        <Paper
          shadow="xs"
          radius="lg"
          p="lg"
          bg="white"
          withBorder
          className="flex flex-1 flex-col"
        >
          <SubSectionTitleRow title="Get Started" icon={BookOpen} />
          <Text c="dimmed" ml="sm" mb="md">
            Read the help guide to find example designs and learn how to import designs, select
            slices, edit crossover spaces, and export your results.
          </Text>

          <Button
            component={Link}
            href="/help"
            radius="md"
            rightSection={<ArrowRight size={16} />}
            className="mt-auto ml-2 self-start"
          >
            Open help guide
          </Button>
        </Paper>
      </Flex>
      <Flex direction="row" m="lg" gap="lg" justify="space-between">
        <Paper shadow="xs" radius="lg" p="lg" bg="white" withBorder className="flex-1">
          <SubSectionTitleRow title="Projects" icon={Library} />
          <ProjectList />
        </Paper>
      </Flex>
    </CentreColumn>
  );
}
