import { Card, Center, Loader, Text } from "@mantine/core";
import { startTransition, Suspense, use, useState } from "react";

import { deleteProject, getProjectList, type ProjectListEntry } from "@/backend/project";
import { closeProject } from "@/stores/ephemeralStore";
import { ProjectInUseError } from "@/stores/persistentProjectStore";

import { DeleteProjectModal } from "./DeleteProjectModal";
import { ProjectCard } from "./ProjectCard";

export const ProjectList = () => {
  const [projectListPromise, setProjectListPromise] = useState(() => getProjectList());

  return (
    <Suspense
      fallback={
        <div className="m-2 mb-6 flex h-35 items-center justify-center">
          <Loader />
        </div>
      }
    >
      <ProjectListContent
        projectListPromise={projectListPromise}
        onDeleted={() => startTransition(() => setProjectListPromise(getProjectList()))}
      />
    </Suspense>
  );
};

interface ProjectListContentProps {
  projectListPromise: Promise<ProjectListEntry[]>;
  onDeleted: () => void;
}

const ProjectListContent = ({ projectListPromise, onDeleted }: ProjectListContentProps) => {
  const projects = use(projectListPromise);
  const [selectedDeleteProject, setSelectedDeleteProject] = useState<ProjectListEntry | null>(null);
  const [deleteModalOpened, setDeleteModalOpened] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const projectName = selectedDeleteProject?.projectName ?? "";

  const cancelDelete = () => {
    if (!isDeleting) {
      setDeleteModalOpened(false);
    }
  };

  const handleDelete = async () => {
    if (selectedDeleteProject === null || !deleteModalOpened || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");

    try {
      closeProject(selectedDeleteProject.projectId);
      await deleteProject(selectedDeleteProject.projectId);
      setDeleteModalOpened(false);
      onDeleted();
    } catch (e) {
      if (e instanceof ProjectInUseError) {
        setDeleteError("Deletion failed: " + e.message);
      } else {
        console.error("Failed to delete project: ", e);
        setDeleteError("Deletion failed. Please reload the page and try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <DeleteProjectModal
        opened={deleteModalOpened}
        projectName={projectName}
        isDeleting={isDeleting}
        error={deleteError}
        onCancel={cancelDelete}
        onConfirm={() => void handleDelete()}
        onClosed={() => {
          setSelectedDeleteProject(null);
          setDeleteError("");
        }}
      />
      <div className="m-2 mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {projects.map((p) => (
          <ProjectCard
            key={p.projectId}
            id={p.projectId}
            name={p.projectName}
            lastEdited={p.savedEditTimestamp}
            onDelete={() => {
              setSelectedDeleteProject(p);
              setDeleteModalOpened(true);
            }}
          />
        ))}

        {projects.length === 0 && (
          <Card
            component="div"
            shadow="xs"
            radius="md"
            withBorder
            className="h-[143.8px] border-dashed bg-primary-50/20 p-4"
          >
            <Center style={{ width: "100%", height: "100%" }}>
              <Text c="dimmed">No projects imported yet</Text>
            </Center>
          </Card>
        )}
      </div>
    </>
  );
};
