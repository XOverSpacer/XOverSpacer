import { ActionIcon, Card, Divider, Group, Tooltip } from "@mantine/core";
import { Trash } from "lucide-react";
import { Link } from "wouter";

import { TimeAgoWrapped } from "@/components/TimeAgoWrapped/TimeAgoWrapped";

interface ProjectCardProps {
  id: string;
  name: string;
  lastEdited: Date;
  onDelete: () => void;
}

export const ProjectCard = ({ id, name, lastEdited, onDelete }: ProjectCardProps) => {
  return (
    <Card
      radius="md"
      withBorder
      className="relative cursor-pointer border-primary-200 bg-primary-50/50 p-4 pb-0 shadow-sm shadow-primary-200/60 select-none hover:bg-primary-50 hover:shadow-md hover:shadow-primary-200/80"
    >
      <Link
        href={`/project/${id}`}
        className="line-clamp-2 h-[56px] text-xl/7 font-[450] after:absolute after:inset-0 after:z-10"
      >
        {name || "Unnamed Project"}
      </Link>
      <Divider className="mt-4 mb-3" />
      <Group justify="space-between" gap="xs" wrap="nowrap">
        <em className="mb-4">
          Last edited <TimeAgoWrapped date={lastEdited} />
        </em>
        <Tooltip label="Delete project">
          <ActionIcon
            c="dimmed"
            color="brand.7"
            variant="subtle"
            className="relative z-20 mb-[0.8rem] shrink-0"
            aria-label="Delete project"
            onClick={onDelete}
          >
            <Trash size={18} className="text-primary-700" />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Card>
  );
};
