import { Button, Group, Modal, ScrollArea, Text, Tooltip } from "@mantine/core";

interface DeleteProjectModalProps {
  opened: boolean;
  projectName: string;
  // a delete is in progress: the dialog cannot be dismissed and Cancel is disabled
  isDeleting: boolean;
  // message shown in red under the warning, empty for none
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
  // the close animation has finished; the caller can clear the selected project
  onClosed?: () => void;
}

// confirmation dialog shown before a project is permanently deleted
export function DeleteProjectModal({
  opened,
  projectName,
  isDeleting,
  error,
  onCancel,
  onConfirm,
  onClosed,
}: DeleteProjectModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onCancel}
      onExitTransitionEnd={onClosed}
      title={
        <Text component="span" fw={700} size="lg">
          Delete &thinsp;
          <span className="font-mono wrap-anywhere whitespace-pre-wrap">
            {projectName || "Unnamed Project"}
          </span>
          &thinsp;?
        </Text>
      }
      closeOnClickOutside={!isDeleting}
      closeOnEscape={!isDeleting}
      withCloseButton={false}
      size="auto"
      scrollAreaComponent={ScrollArea.Autosize}
      styles={{ content: { overflow: "clip" }, header: { position: "static" } }}
      classNames={{
        content: "max-w-[min(80dvw,700px)]",
      }}
    >
      <Text>The above project will be deleted. This cannot be undone.</Text>
      {error && (
        <Text c="red" role="alert" mt="sm">
          {error}
        </Text>
      )}
      <Group mt="lg">
        <Tooltip label="Keep the project and close (Esc)" withArrow>
          <Button variant="default" onClick={onCancel} disabled={isDeleting} data-autofocus>
            Cancel
          </Button>
        </Tooltip>
        <Tooltip label="Permanently delete this project" withArrow>
          <Button color="red" loading={isDeleting} onClick={onConfirm}>
            Delete project
          </Button>
        </Tooltip>
      </Group>
    </Modal>
  );
}
