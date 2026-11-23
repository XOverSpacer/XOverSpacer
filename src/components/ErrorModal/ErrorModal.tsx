import { Button, Group, Modal, Text } from "@mantine/core";

interface ErrorModalProps {
  opened: boolean;
  onClose: () => void;
  title: string;
  message: string;
}

export function ErrorModal({ opened, onClose, title, message }: ErrorModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {title}
        </Text>
      }
      centered
      size="md"
    >
      <Text style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message}</Text>

      <Group justify="flex-end" mt="lg">
        <Button onClick={onClose}>Close</Button>
      </Group>
    </Modal>
  );
}
